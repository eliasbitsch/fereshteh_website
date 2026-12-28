//! Splits a content stream into operators without copying anything else, so
//! the original bytes can be written back unchanged.

pub struct Operation<'a> {
    pub operator: &'a [u8],
    /// Numbers directly in front of the operator (not those inside arrays).
    pub numbers: Vec<f64>,
    /// Last name in front of the operator, without the slash.
    pub name: Option<&'a [u8]>,
    /// Where the operands start and where the operator ends.
    pub start: usize,
    pub end: usize,
}

pub struct Tokens<'a> {
    data: &'a [u8],
    at: usize,
}

const fn is_space(b: u8) -> bool {
    matches!(b, 0 | 9 | 10 | 12 | 13 | 32)
}

const fn is_delimiter(b: u8) -> bool {
    matches!(
        b,
        b'(' | b')' | b'<' | b'>' | b'[' | b']' | b'{' | b'}' | b'/' | b'%'
    )
}

impl<'a> Tokens<'a> {
    pub fn new(data: &'a [u8]) -> Self {
        Tokens { data, at: 0 }
    }

    fn word(&mut self) -> &'a [u8] {
        let start = self.at;
        while self
            .data
            .get(self.at)
            .is_some_and(|&b| !is_space(b) && !is_delimiter(b))
        {
            self.at += 1;
        }
        &self.data[start..self.at]
    }

    fn string(&mut self) -> Result<(), String> {
        let mut depth = 0;
        while let Some(&b) = self.data.get(self.at) {
            self.at += 1;
            match b {
                b'\\' => self.at += 1,
                b'(' => depth += 1,
                b')' => {
                    depth -= 1;
                    if depth == 0 {
                        return Ok(());
                    }
                }
                _ => {}
            }
        }
        Err("string without end".into())
    }

    /// Skips the bytes of an inline picture; `at` is behind "ID".
    fn inline_image(&mut self) -> Result<(), String> {
        let mut i = self.at + 1;
        while i + 2 < self.data.len() {
            let ends = self.data.get(i + 3).is_none_or(|&b| is_space(b));
            if is_space(self.data[i]) && &self.data[i + 1..i + 3] == b"EI" && ends {
                self.at = i + 3;
                return Ok(());
            }
            i += 1;
        }
        Err("inline picture without end".into())
    }

    pub fn next(&mut self) -> Result<Option<Operation<'a>>, String> {
        let mut numbers = Vec::new();
        let mut name = None;
        let mut nested = 0;
        let mut start = None;
        loop {
            let Some(&b) = self.data.get(self.at) else {
                return Ok(None);
            };
            if !is_space(b) && b != b'%' {
                start.get_or_insert(self.at);
            }
            match b {
                _ if is_space(b) => self.at += 1,
                b'%' => {
                    while self
                        .data
                        .get(self.at)
                        .is_some_and(|&b| b != b'\n' && b != b'\r')
                    {
                        self.at += 1;
                    }
                }
                b'(' => self.string()?,
                b'<' if self.data.get(self.at + 1) != Some(&b'<') => {
                    while self.data.get(self.at).is_some_and(|&b| b != b'>') {
                        self.at += 1;
                    }
                    self.at += 1;
                }
                b'<' => {
                    nested += 1;
                    self.at += 2;
                }
                b'>' => {
                    nested -= 1;
                    self.at += 2;
                }
                b'[' => {
                    nested += 1;
                    self.at += 1;
                }
                b']' => {
                    nested -= 1;
                    self.at += 1;
                }
                b'/' => {
                    self.at += 1;
                    let word = self.word();
                    if nested == 0 {
                        name = Some(word);
                    }
                }
                _ if is_delimiter(b) => return Err("unexpected character".into()),
                _ => {
                    let word = self.word();
                    if nested > 0 || matches!(word, b"true" | b"false" | b"null") {
                        continue;
                    }
                    if matches!(b, b'0'..=b'9' | b'+' | b'-' | b'.') {
                        numbers.push(number(word)?);
                        continue;
                    }
                    if word == b"ID" {
                        self.inline_image()?;
                    }
                    let start = start.unwrap_or(self.at);
                    return Ok(Some(Operation {
                        operator: word,
                        numbers,
                        name,
                        start,
                        end: self.at,
                    }));
                }
            }
        }
    }
}

fn number(word: &[u8]) -> Result<f64, String> {
    std::str::from_utf8(word)
        .ok()
        .and_then(|w| w.parse::<f64>().ok())
        .filter(|n| n.is_finite())
        .ok_or_else(|| "unreadable number".into())
}
