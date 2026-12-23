//! Where the cells of a table stand on the pages (Zemp Lite 0.4.1, step 17b; open decision
//! #437, revamped, point 7). While the cursor is in a table typed in the paper, the page
//! shows the edges of the table's cells, and a click on a cell takes the cursor to it: this
//! file finds the rectangle of each cell.
//!
//! Typst 0.15.1 keeps no size for a cell in a page's frames: a cell's frame is taken apart
//! into the table's own, and the table's too into what is round it. Two things it does
//! keep. Where a table has a fill, each cell's background is one rectangle of the cell's
//! very size on each page the cell stands on, drawn with the table's own place in the
//! source. And where a cell begins, Typst leaves the cell itself as a tag at its top left
//! corner, with the row and the column Typst set it at. So the paper is set apart with the
//! table given a fill, which moves nothing, and the two are read together here: a rectangle
//! whose corner is a cell's is that cell.
//!
//! A cell that runs over a page has a rectangle on each, and its tag on the first: the rest
//! of it is a rectangle of no cell. Headings set again on a later page are tagged again.

use typst::foundations::{Smart, StyleChain};
use typst::introspection::{Location, Tag};
use typst::layout::{Abs, Frame, FrameItem, Point, Transform};
use typst::model::{TableCell, TableElem};
use typst::syntax::Span;
use typst::visualize::Geometry;
use typst_layout::PagedDocument;

/// How near a rectangle's corner and a cell's stand to be the same, in points.
const SAME: f64 = 0.05;

/// The rectangle of a cell on a page, in points from the page's top left.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cell {
    pub page: usize,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    /// The column and the row Typst set the cell at, from 0, and the columns and rows it
    /// takes; `None` for the rest of a cell that began on a page before.
    pub place: Option<[usize; 4]>,
}

/// A line of the table on a page, from one end to the other, in points.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rule {
    pub page: usize,
    pub x0: f64,
    pub y0: f64,
    pub x1: f64,
    pub y1: f64,
}

struct Walk {
    /// The table looked for, and its place in the source: what Typst draws for it has the same.
    table: Location,
    span: Span,
    /// The tables that are open where the walk stands, the last the innermost.
    open: Vec<Location>,
    page: usize,
    cells: Vec<Cell>,
    rules: Vec<Rule>,
    /// Where each cell of the table begins: the page, the point, and its place in the table.
    corners: Vec<(usize, f64, f64, [usize; 4])>,
}

impl Walk {
    fn point(ts: Transform, at: Point, x: Abs, y: Abs) -> (f64, f64) {
        let moved = Point::new(at.x + x, at.y + y).transform(ts);
        (moved.x.to_pt(), moved.y.to_pt())
    }

    fn within(&self) -> bool {
        self.open.last() == Some(&self.table)
    }

    fn frame(&mut self, frame: &Frame, ts: Transform) {
        for (at, item) in frame.items() {
            match item {
                FrameItem::Tag(Tag::Start(content, _)) => {
                    if content.is::<TableElem>() {
                        if let Some(location) = content.location() {
                            self.open.push(location);
                        }
                    } else if self.within()
                        && let Some(cell) = content.to_packed::<TableCell>()
                    {
                        let styles = StyleChain::default();
                        let (Smart::Custom(column), Smart::Custom(row)) =
                            (cell.x.get(styles), cell.y.get(styles))
                        else {
                            continue;
                        };
                        let (x, y) = Self::point(ts, *at, Abs::zero(), Abs::zero());
                        let place = [
                            column,
                            row,
                            cell.colspan.get(styles).get(),
                            cell.rowspan.get(styles).get(),
                        ];
                        self.corners.push((self.page, x, y, place));
                    }
                }
                FrameItem::Tag(Tag::End(location, _, _)) => {
                    if let Some(index) = self.open.iter().rposition(|one| one == location) {
                        self.open.truncate(index);
                    }
                }
                FrameItem::Group(group) => {
                    let inner = ts
                        .pre_concat(Transform::translate(at.x, at.y))
                        .pre_concat(group.transform);
                    self.frame(&group.frame, inner);
                }
                FrameItem::Shape(shape, span) if *span == self.span && self.within() => {
                    match &shape.geometry {
                        Geometry::Rect(size) if shape.fill.is_some() => {
                            let (x0, y0) = Self::point(ts, *at, Abs::zero(), Abs::zero());
                            let (x1, y1) = Self::point(ts, *at, size.x, size.y);
                            self.cells.push(Cell {
                                page: self.page,
                                x: x0.min(x1),
                                y: y0.min(y1),
                                width: (x1 - x0).abs(),
                                height: (y1 - y0).abs(),
                                place: None,
                            });
                        }
                        Geometry::Line(to) => {
                            let (x0, y0) = Self::point(ts, *at, Abs::zero(), Abs::zero());
                            let (x1, y1) = Self::point(ts, *at, to.x, to.y);
                            self.rules.push(Rule {
                                page: self.page,
                                x0,
                                y0,
                                x1,
                                y1,
                            });
                        }
                        _ => {}
                    }
                }
                _ => {}
            }
        }
    }
}

/// The rectangles of the cells of one table of a document, in the order of its pages, and
/// the table's lines. The table is known by its place among the document's elements and by
/// its place in the source, which the backgrounds and the lines Typst draws for it share.
pub fn cells(document: &PagedDocument, table: Location, span: Span) -> (Vec<Cell>, Vec<Rule>) {
    let mut walk = Walk {
        table,
        span,
        open: Vec::new(),
        page: 0,
        cells: Vec::new(),
        rules: Vec::new(),
        corners: Vec::new(),
    };
    for (index, page) in document.pages().iter().enumerate() {
        walk.page = index;
        walk.frame(&page.frame, Transform::identity());
    }
    let Walk {
        mut cells,
        rules,
        corners,
        ..
    } = walk;
    for cell in &mut cells {
        cell.place = corners
            .iter()
            .find(|(page, x, y, _)| {
                *page == cell.page && (x - cell.x).abs() < SAME && (y - cell.y).abs() < SAME
            })
            .map(|(_, _, _, place)| *place);
    }
    (cells, rules)
}
