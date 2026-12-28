use crate::fit::fit_document;
use crate::tokens::Tokens;
use lopdf::content::Content;
use lopdf::{Dictionary, Document, Object, ObjectId, Stream, dictionary};

const PAGE: [i64; 4] = [0, 0, 1000, 1000];

fn form(document: &mut Document, content: &str, resources: Dictionary) -> ObjectId {
    let dictionary = dictionary! {
        "Type" => "XObject", "Subtype" => "Form",
        "BBox" => PAGE.map(Object::Integer).to_vec(),
        "Resources" => resources,
    };
    document.add_object(Stream::new(dictionary, content.into()))
}

fn page(document: &mut Document, content: &str, resources: Dictionary) -> ObjectId {
    let content = document.add_object(Stream::new(Dictionary::new(), content.into()));
    let pages = document.new_object_id();
    let page = document.add_object(dictionary! {
        "Type" => "Page", "Parent" => pages, "Contents" => content, "Resources" => resources,
    });
    document.objects.insert(
        pages,
        Object::Dictionary(dictionary! {
            "Type" => "Pages", "Kids" => vec![page.into()], "Count" => 1,
            "MediaBox" => PAGE.map(Object::Integer).to_vec(),
        }),
    );
    let catalog = document.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages });
    document.trailer.set("Root", catalog);
    page
}

fn size(document: &Document, id: ObjectId) -> Vec<f64> {
    let stream = document.get_object(id).unwrap().as_stream().unwrap();
    let values = stream.dict.get(b"BBox").unwrap().as_array().unwrap();
    values.iter().map(|v| v.as_float_f64().unwrap()).collect()
}

/// A page that paints a full-size group through a soft mask of 100 x 50.
fn masked(mask: Dictionary, between: &str) -> (Document, ObjectId, ObjectId, ObjectId) {
    let mut document = Document::with_version("1.7");
    let button = form(
        &mut document,
        "q 0.5 0 0 0.5 0 0 cm 200 400 200 100 re f Q",
        Dictionary::new(),
    );
    let art = form(&mut document, "0 0 1000 1000 re f", Dictionary::new());
    let mut soft = dictionary! { "S" => "Alpha", "G" => button };
    soft.extend(&mask);
    let resources = dictionary! {
        "ExtGState" => dictionary! {
            "M" => dictionary! { "SMask" => soft },
            "Off" => dictionary! { "SMask" => "None" },
        },
        "XObject" => dictionary! { "Art" => art },
    };
    let content = format!("q /M gs {between} /Art Do Q 1 0 0 rg");
    let page = page(&mut document, &content, resources);
    (document, page, button, art)
}

fn clips(document: &Document, page: ObjectId) -> usize {
    let content = Content::decode(&document.get_page_content(page)).unwrap();
    content
        .operations
        .iter()
        .filter(|o| o.operator == "W")
        .count()
}

#[test]
fn groups_shrink_to_what_they_paint() {
    let (mut document, page, button, art) = masked(Dictionary::new(), "");
    fit_document(&mut document).unwrap();
    // 100 200 200 250 plus the margin on both sides
    assert_eq!(size(&document, button), [99.0, 199.0, 201.0, 251.0]);
    assert_eq!(size(&document, art), [0.0, 0.0, 1000.0, 1000.0]);
    assert_eq!(clips(&document, page), 1);
    let text = String::from_utf8(document.get_page_content(page)).unwrap();
    assert!(text.contains("/M gs\n99.00000 199.00000 102.00000 52.00000 re W n\n"));
}

#[test]
fn masks_that_show_the_outside_do_not_clip() {
    let inverted = Stream::new(
        dictionary! { "FunctionType" => 4 },
        b"{0 gt {0 }{1 } ifelse }".into(),
    );
    let same = Stream::new(
        dictionary! { "FunctionType" => 4 },
        b"{0 gt {1 }{0 } ifelse }".into(),
    );
    for (mask, expected) in [
        (dictionary! { "TR" => inverted }, 0),
        (dictionary! { "BC" => vec![1.into()] }, 0),
        (dictionary! { "TR" => same }, 1),
        (dictionary! { "TR" => "Identity" }, 1),
    ] {
        let (mut document, page, ..) = masked(mask, "");
        fit_document(&mut document).unwrap();
        assert_eq!(clips(&document, page), expected);
    }
}

#[test]
fn a_mask_that_is_switched_off_again_does_not_clip() {
    let (mut document, page, ..) = masked(Dictionary::new(), "/Off gs");
    fit_document(&mut document).unwrap();
    assert_eq!(clips(&document, page), 0);
}

#[test]
fn unreadable_content_is_an_error() {
    let (mut document, ..) = masked(Dictionary::new(), "(never closed");
    assert!(fit_document(&mut document).is_err());
}

#[test]
fn a_group_that_contains_itself_ends() {
    let mut document = Document::with_version("1.7");
    let id = form(&mut document, "/Me Do", Dictionary::new());
    let resources = dictionary! { "XObject" => dictionary! { "Me" => id } };
    let stream = document
        .get_object_mut(id)
        .unwrap()
        .as_stream_mut()
        .unwrap();
    stream.dict.set("Resources", resources.clone());
    page(&mut document, "/Me Do", resources);
    fit_document(&mut document).unwrap();
    assert_eq!(size(&document, id), [0.0, 0.0, 1000.0, 1000.0]);
}

#[test]
fn operators_inside_strings_and_pictures_are_ignored() {
    let data =
        b"[(a\\) Q) -5 <51>] TJ % q\n/P <</A [1 2]>> BDC BI /W 1 ID \x00 Q EI 1 0 0 1 5 -.5 cm";
    let mut tokens = Tokens::new(data);
    let mut found = Vec::new();
    while let Some(op) = tokens.next().unwrap() {
        found.push((
            String::from_utf8_lossy(op.operator).into_owned(),
            op.numbers,
        ));
    }
    let names: Vec<&str> = found.iter().map(|(name, _)| name.as_str()).collect();
    assert_eq!(names, ["TJ", "BDC", "BI", "ID", "cm"]);
    assert_eq!(found[4].1, [1.0, 0.0, 0.0, 1.0, 5.0, -0.5]);
}
