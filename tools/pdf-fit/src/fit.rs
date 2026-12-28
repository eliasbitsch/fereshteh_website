//! Finds out what is really painted and writes it into the PDF.

use crate::geometry::{IDENTITY, Matrix, Rect, UNIT, around, overlap};
use crate::tokens::Tokens;
use lopdf::{Dictionary, Document, Object, ObjectId, Stream};
use std::collections::HashMap;

/// Widest miter allowed by default: corners reach out this many line widths.
const MITER: f64 = 10.0;
/// Fraction of the width that is kept around everything, about two pixels of
/// the largest image level.
const MARGIN: f64 = 1.0 / 2000.0;
/// PDF readers may stop at 28 levels; deeper files are left alone.
const MAX_DEPTH: usize = 28;

#[derive(Clone)]
struct State {
    matrix: Matrix,
    clip: Option<Rect>,
    /// Area outside of which the soft mask hides everything.
    mask: Option<Rect>,
    line: f64,
    /// Position in `inserts` that belongs to the soft mask set at this level.
    from_mask: Option<usize>,
}

#[derive(Default)]
pub struct Fitter {
    boxes: HashMap<ObjectId, Rect>,
    alphas: HashMap<ObjectId, Option<Rect>>,
    pub tightened: usize,
    pub clipped: usize,
}

struct Painted {
    area: Option<Rect>,
    /// New content, if clips were added.
    content: Option<Vec<u8>>,
}

type Outcome<T> = Result<T, String>;

pub fn fit_document(document: &mut Document) -> Outcome<Fitter> {
    let mut fitter = Fitter::default();
    for (_, page) in document.get_pages() {
        let resources = page_resources(document, page);
        let content = document.get_page_content(page);
        let area = page_box(document, page)?;
        let painted = fitter.look(document, &content, &resources, area, 0)?;
        if let Some(content) = painted.content {
            let id = document.add_object(Stream::new(Dictionary::new(), content));
            let page = document.get_dictionary_mut(page).map_err(text)?;
            page.set("Contents", Object::Reference(id));
        }
    }
    Ok(fitter)
}

fn text(error: impl std::fmt::Display) -> String {
    error.to_string()
}

/// Follows references until something else comes.
fn resolve<'a>(document: &'a Document, object: &'a Object) -> &'a Object {
    document.dereference(object).map_or(object, |(_, o)| o)
}

fn entry<'a>(document: &'a Document, dictionary: &'a Dictionary, key: &[u8]) -> Option<&'a Object> {
    let value = resolve(document, dictionary.get(key).ok()?);
    (!matches!(value, Object::Null)).then_some(value)
}

fn numbers<const N: usize>(document: &Document, object: &Object) -> Option<[f64; N]> {
    let values: Vec<f64> = object
        .as_array()
        .ok()?
        .iter()
        .map(|v| resolve(document, v).as_float_f64())
        .collect::<Result<_, _>>()
        .ok()?;
    values.try_into().ok()
}

fn rect(values: [f64; 4]) -> Rect {
    Rect {
        x0: values[0].min(values[2]),
        y0: values[1].min(values[3]),
        x1: values[0].max(values[2]),
        y1: values[1].max(values[3]),
    }
}

fn matrix_of(document: &Document, form: &Dictionary) -> Outcome<Matrix> {
    match entry(document, form, b"Matrix") {
        None => Ok(IDENTITY),
        Some(m) => numbers::<6>(document, m)
            .map(Matrix)
            .ok_or_else(|| "unreadable matrix".into()),
    }
}

/// Looks at a page entry and, if it is missing, at the parents.
fn inherited(document: &Document, page: ObjectId, key: &[u8]) -> Option<Object> {
    let mut node = document.get_dictionary(page).ok()?;
    for _ in 0..50 {
        if let Some(value) = entry(document, node, key) {
            return Some(value.clone());
        }
        node = entry(document, node, b"Parent")?.as_dict().ok()?;
    }
    None
}

fn page_resources(document: &Document, page: ObjectId) -> Dictionary {
    inherited(document, page, b"Resources")
        .and_then(|r| r.as_dict().ok().cloned())
        .unwrap_or_default()
}

fn page_box(document: &Document, page: ObjectId) -> Outcome<Rect> {
    let media = inherited(document, page, b"MediaBox").ok_or("page without size")?;
    numbers::<4>(document, &media)
        .map(rect)
        .ok_or_else(|| "unreadable page size".into())
}

/// Is a mask value of 0 still 0 after this transfer function?
fn keeps_zero(document: &Document, mask: &Dictionary) -> bool {
    match entry(document, mask, b"TR") {
        None => true,
        Some(Object::Name(name)) => name == b"Identity",
        // The only one Ghostscript and Figma use that qualifies.
        Some(Object::Stream(stream)) => {
            let code = plain(stream).unwrap_or_default();
            let words: Vec<&[u8]> = code
                .split(|b| b" \t\r\n{}".contains(b))
                .filter(|w| !w.is_empty())
                .collect();
            let expected: [&[u8]; 6] = [b"0", b"gt", b"1", b"0", b"ifelse", b""];
            words == expected[..5]
        }
        Some(_) => false,
    }
}

fn plain(stream: &Stream) -> Outcome<Vec<u8>> {
    if stream.dict.get(b"Filter").is_err() {
        return Ok(stream.content.clone());
    }
    stream.decompressed_content().map_err(text)
}

impl Fitter {
    /// Replaces the BBox of a form by the box of what it paints.
    fn form(&mut self, document: &mut Document, id: ObjectId, depth: usize) -> Outcome<Rect> {
        if let Some(known) = self.boxes.get(&id) {
            return Ok(*known);
        }
        if depth > MAX_DEPTH {
            return Err("nested too deeply".into());
        }
        let stream = document
            .get_object(id)
            .and_then(Object::as_stream)
            .map_err(text)?;
        let old = entry(document, &stream.dict, b"BBox")
            .and_then(|b| numbers::<4>(document, b))
            .map(rect)
            .ok_or("form without size")?;
        self.boxes.insert(id, old); // a form that contains itself ends here
        let Some(Object::Dictionary(resources)) = entry(document, &stream.dict, b"Resources")
        else {
            return Ok(old); // uses the names of the page, too rare to follow
        };
        let (resources, content) = (resources.clone(), plain(stream)?);
        let painted = self.look(document, &content, &resources, old, depth + 1)?;

        let margin = old.width() * MARGIN;
        let new = match painted.area {
            Some(area) => overlap(Some(area.grow(margin)), Some(old)).unwrap_or(old),
            None => Rect {
                x1: old.x0 + margin,
                y1: old.y0 + margin,
                ..old
            },
        };
        let stream = document
            .get_object_mut(id)
            .and_then(Object::as_stream_mut)
            .map_err(text)?;
        if let Some(content) = painted.content {
            stream.set_plain_content(content);
            stream.dict.remove(b"DecodeParms");
        }
        if new != old {
            let values = [new.x0, new.y0, new.x1, new.y1];
            stream
                .dict
                .set("BBox", values.map(Object::Real).to_vec());
            self.tightened += 1;
        }
        self.boxes.insert(id, new);
        Ok(new)
    }

    /// Part of a picture that is not fully transparent, in the unit square.
    fn visible(&mut self, document: &Document, id: ObjectId, image: &Dictionary) -> Option<Rect> {
        if let Some(known) = self.alphas.get(&id) {
            return *known;
        }
        let found = match entry(document, image, b"SMask") {
            Some(Object::Stream(mask)) => visible_part(document, mask).unwrap_or(Some(UNIT)),
            _ => Some(UNIT),
        };
        self.alphas.insert(id, found);
        found
    }

    /// Runs through a content stream and notes where it paints.
    fn look(
        &mut self,
        document: &mut Document,
        content: &[u8],
        resources: &Dictionary,
        limit: Rect,
        depth: usize,
    ) -> Outcome<Painted> {
        let margin = limit.width() * MARGIN;
        let part = |key: &[u8]| {
            entry(document, resources, key)
                .and_then(|o| o.as_dict().ok().cloned())
                .unwrap_or_default()
        };
        let (forms, settings) = (part(b"XObject"), part(b"ExtGState"));

        let everything = Some(Rect {
            x0: -1e12,
            y0: -1e12,
            x1: 1e12,
            y1: 1e12,
        });
        let mut state = State {
            matrix: IDENTITY,
            clip: Some(limit),
            mask: everything,
            line: 1.0,
            from_mask: None,
        };
        let mut saved = Vec::new();
        let mut area = None;
        let mut path: Vec<(f64, f64)> = Vec::new();
        let mut clips_next = false;
        let mut in_text = false;
        // (position, bytes); an empty entry was taken back.
        let mut inserts: Vec<(usize, String)> = Vec::new();

        let mut tokens = Tokens::new(content);
        while let Some(op) = tokens.next()? {
            let n = &op.numbers;
            let need = |count: usize| {
                if n.len() == count {
                    Ok(())
                } else {
                    Err(String::from("wrong number of values"))
                }
            };
            match op.operator {
                b"q" => {
                    saved.push(state.clone());
                    state.from_mask = None;
                }
                b"Q" => state = saved.pop().unwrap_or(state),
                b"cm" => {
                    need(6)?;
                    let m = Matrix([n[0], n[1], n[2], n[3], n[4], n[5]]);
                    state.matrix = m.then(&state.matrix);
                }
                b"w" => {
                    need(1)?;
                    state.line = n[0];
                }
                b"m" | b"l" | b"c" | b"v" | b"y" => {
                    if n.len() % 2 != 0 {
                        return Err("odd number of coordinates".into());
                    }
                    path.extend(n.as_chunks::<2>().0.iter().map(|p| state.matrix.apply(p[0], p[1])));
                }
                b"re" => {
                    need(4)?;
                    for (x, y) in [(0.0, 0.0), (n[2], 0.0), (0.0, n[3]), (n[2], n[3])] {
                        path.push(state.matrix.apply(n[0] + x, n[1] + y));
                    }
                }
                b"W" | b"W*" => clips_next = true,
                b"f" | b"F" | b"f*" | b"B" | b"B*" | b"b" | b"b*" | b"S" | b"s" | b"n" => {
                    // Thin shapes still paint a pixel, hence the margin.
                    let shape = Rect::of_points(&path).map(|r| r.grow(margin));
                    if op.operator != b"n" {
                        let is_filled = matches!(op.operator, b"f" | b"F" | b"f*");
                        let line = state.line * state.matrix.stretch() * MITER;
                        let ink = shape.map(|r| r.grow(if is_filled { 0.0 } else { line }));
                        area = around(area, overlap(overlap(ink, state.clip), state.mask));
                    }
                    if clips_next {
                        state.clip = overlap(state.clip, shape);
                    }
                    clips_next = false;
                    path.clear();
                }
                b"BT" => in_text = true,
                b"ET" => in_text = false,
                // Exact text boxes would need the fonts; the clip is enough.
                b"sh" | b"Tj" | b"TJ" | b"'" | b"\"" => {
                    area = around(area, overlap(state.clip, state.mask));
                }
                b"EI" | b"ID" => {
                    let ink = Some(UNIT.through(&state.matrix).grow(margin));
                    area = around(area, overlap(overlap(ink, state.clip), state.mask));
                }
                b"gs" => {
                    let name = op.name.ok_or("gs without name")?;
                    let Some(Object::Dictionary(setting)) = entry(document, &settings, name) else {
                        return Err("unknown graphics state".into());
                    };
                    if let Some(width) = entry(document, setting, b"LW") {
                        state.line = width.as_float_f64().map_err(text)?;
                    }
                    let Some(mask) = entry(document, setting, b"SMask") else {
                        continue;
                    };
                    if let Some(old) = state.from_mask.take() {
                        inserts[old].1.clear(); // replaced at the same level
                    }
                    state.mask = everything;
                    let Object::Dictionary(mask) = mask else {
                        continue;
                    };
                    let is_clear_outside =
                        keeps_zero(document, mask) && entry(document, mask, b"BC").is_none();
                    let group = mask
                        .get(b"G")
                        .and_then(Object::as_reference)
                        .map_err(text)?;
                    let inside = self.form(document, group, depth)?;
                    if !is_clear_outside {
                        continue;
                    }
                    let form = document
                        .get_object(group)
                        .and_then(Object::as_stream)
                        .map_err(text)?;
                    let here = inside.through(&matrix_of(document, &form.dict)?);
                    state.mask = Some(here.through(&state.matrix));
                    // Path operators are not allowed between BT and ET.
                    if !in_text && path.is_empty() && here.is_finite() {
                        state.from_mask = Some(inserts.len());
                        inserts.push((op.end, clip_code(&here)));
                    }
                }
                b"Do" => {
                    let name = op.name.ok_or("Do without name")?;
                    let id = forms
                        .get(name)
                        .and_then(Object::as_reference)
                        .map_err(text)?;
                    let stream = document
                        .get_object(id)
                        .and_then(Object::as_stream)
                        .map_err(text)?;
                    let kind =
                        entry(document, &stream.dict, b"Subtype").and_then(|s| s.as_name().ok());
                    let ink = if kind == Some(b"Image") {
                        let seen = self.visible(document, id, &stream.dict);
                        if seen.is_none_or(|r| r.area() < 0.5) && !in_text {
                            let r = seen.unwrap_or(Rect {
                                x1: 0.0,
                                y1: 0.0,
                                ..UNIT
                            });
                            inserts.push((op.start, format!("q{}", clip_code(&r))));
                            inserts.push((op.end, "\nQ\n".into()));
                        }
                        seen.map(|r| r.through(&state.matrix))
                    } else if kind == Some(b"Form") {
                        let m = matrix_of(document, &stream.dict)?.then(&state.matrix);
                        Some(self.form(document, id, depth)?.through(&m))
                    } else {
                        return Err("unknown kind of object".into());
                    };
                    area = around(area, overlap(overlap(ink, state.clip), state.mask));
                }
                _ => {}
            }
        }

        inserts.retain(|(_, code)| !code.is_empty());
        self.clipped += inserts.len();
        let content = (!inserts.is_empty()).then(|| {
            let mut result = Vec::with_capacity(content.len() + inserts.len() * 48);
            let mut from = 0;
            for (at, code) in &inserts {
                result.extend_from_slice(&content[from..*at]);
                result.extend_from_slice(code.as_bytes());
                from = *at;
            }
            result.extend_from_slice(&content[from..]);
            result
        });
        Ok(Painted { area, content })
    }
}

fn clip_code(r: &Rect) -> String {
    format!(
        "\n{:.5} {:.5} {:.5} {:.5} re W n\n",
        r.x0,
        r.y0,
        r.width(),
        r.height()
    )
}

fn visible_part(document: &Document, mask: &Stream) -> Option<Option<Rect>> {
    let size = |key: &[u8]| {
        entry(document, &mask.dict, key)?
            .as_i64()
            .ok()?
            .try_into()
            .ok()
    };
    let (width, height): (usize, usize) = (size(b"Width")?, size(b"Height")?);
    let is_simple = size(b"BitsPerComponent") == Some(8usize)
        && entry(document, &mask.dict, b"Decode").is_none()
        && matches!(entry(document, &mask.dict, b"Filter"), Some(Object::Name(f)) if f == b"FlateDecode");
    if !is_simple {
        return None;
    }
    let values = mask.decompressed_content().ok()?;
    if width == 0 || values.len() != width * height {
        return None;
    }
    let (mut left, mut right, mut top, mut bottom) = (width, 0, height, 0);
    for (y, row) in values.chunks_exact(width).enumerate() {
        if let Some(first) = row.iter().position(|&v| v != 0) {
            let last = row.iter().rposition(|&v| v != 0).unwrap_or(first);
            left = left.min(first);
            right = right.max(last);
            top = top.min(y);
            bottom = y;
        }
    }
    if left > right {
        return Some(None);
    }
    // Two pixels more, because neighbours blend into each other when scaled.
    let (w, h) = (width as f64, height as f64);
    Some(Some(Rect {
        x0: ((left as f64 - 2.0) / w).max(0.0),
        x1: ((right as f64 + 3.0) / w).min(1.0),
        y0: (1.0 - (bottom as f64 + 3.0) / h).max(0.0),
        y1: (1.0 - (top as f64 - 2.0) / h).min(1.0),
    }))
}
