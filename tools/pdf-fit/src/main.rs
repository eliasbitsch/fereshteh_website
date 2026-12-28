//! Prepares a PDF so that PDFium renders it up to 50 times faster. Every pixel
//! stays the same.
//!
//!     pdf-fit <in.pdf> <out.pdf>
//!
//! Figma exports that went through Ghostscript give every group and every soft
//! mask the size of the whole page, even if it only holds a small button. The
//! renderer then blends page-sized pictures hundreds of times. This tool finds
//! out where each group really paints and writes that box into the file, and it
//! clips everything behind a soft mask to the area the mask lets through.
//!
//! Anything unusual ends with an error and without a file; the converter then
//! uses the original PDF.

mod fit;
mod geometry;
mod tokens;

#[cfg(test)]
mod tests;

fn run(source: &str, target: &str) -> Result<(), String> {
    let mut document = lopdf::Document::load(source).map_err(|e| e.to_string())?;
    if document.is_encrypted() {
        return Err("encrypted".into());
    }
    let fitter = fit::fit_document(&mut document)?;
    document.save(target).map_err(|e| e.to_string())?;
    println!("boxes: {}, clips: {}", fitter.tightened, fitter.clipped);
    Ok(())
}

fn main() {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let [source, target] = arguments.as_slice() else {
        eprintln!("pdf-fit <in.pdf> <out.pdf>");
        std::process::exit(2);
    };
    if let Err(error) = run(source, target) {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
