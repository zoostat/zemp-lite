//! Where a change stands on the pages (Zemp Lite 0.4.1, step 16a; open decision #437, point
//! 8). A paper is set with a text that is tried and not yet written, and the page draws a
//! line round what the change set: this file finds the rectangles of that line.
//!
//! The change is a range of bytes of one source, as the source stands with the change in it.
//! Two things of a page are the change's:
//!
//! 1. what was set from the range itself: a letter whose place in the source lies in it, and
//!    a rule or a picture whose own place does;
//! 2. what stands inside an element written in the range, wherever it came from: the rows of
//!    a table a script wrote and the paper includes, the number Typst sets before a caption,
//!    the mark of a footnote and its words at the page's foot.
//!
//! Typst brackets what an element set between two tags in the page's frames, the frames read
//! in their order, and that is how (2) is found. Three things of Typst 0.15.1 are allowed
//! for. A tag that closes the last element of a page stands at the head of the next page, so
//! a page's foot and the next page's head lie between an element's two tags: Typst marks
//! these as artifacts, and an artifact is not taken as part of what is open around it. A
//! frame that belongs to an element set elsewhere (a footnote's words, a figure that floats,
//! a cell that runs over a page) names that element as its parent, and is taken or left by
//! it. And a paragraph, a list and a group of citations take their place in the source from
//! the first thing in them, so their own place says nothing of a change that begins one.
//!
//! What a change set in an equation is one rectangle to a line (step 16b). Typst sets the
//! signs of a formula each on its own, a thick space apart at a relation and half an em and
//! more between the columns of a matrix or the two sides of a set of cases: further than two
//! words of a line stand. So in one equation the signs of one line are drawn as one however
//! far apart they stand, and a matrix written into a formula has one line round it.

use std::collections::{HashMap, HashSet};
use std::ops::Range;

use typst::WorldExt;
use typst::foundations::Content;
use typst::introspection::{Location, Tag};
use typst::layout::{Frame, FrameItem, Point, Size, Transform};
use typst::math::EquationElem;
use typst::model::{CiteGroup, EnumElem, ListElem, ParElem, TermsElem};
use typst::pdf::ArtifactElem;
use typst::syntax::{FileId, Source, Span, SyntaxKind};
use typst::text::TextItem;
use typst_layout::PagedDocument;

use super::Held;

/// How near two rectangles of one line of text stand to be drawn as one, in points.
const NEAR: f64 = 3.0;

/// The most rectangles a page is given before they are drawn as the one that holds them all.
const MOST: usize = 120;

/// A rectangle of a page, in points from the page's top left.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Area {
    pub x0: f64,
    pub y0: f64,
    pub x1: f64,
    pub y1: f64,
}

impl Area {
    /// The least rectangle that holds these points.
    fn of(points: [Point; 4]) -> Area {
        let mut area = Area {
            x0: f64::INFINITY,
            y0: f64::INFINITY,
            x1: f64::NEG_INFINITY,
            y1: f64::NEG_INFINITY,
        };
        for point in points {
            area.x0 = area.x0.min(point.x.to_pt());
            area.y0 = area.y0.min(point.y.to_pt());
            area.x1 = area.x1.max(point.x.to_pt());
            area.y1 = area.y1.max(point.y.to_pt());
        }
        area
    }

    fn sound(&self) -> bool {
        [self.x0, self.y0, self.x1, self.y1]
            .iter()
            .all(|value| value.is_finite())
            && self.x1 >= self.x0
            && self.y1 >= self.y0
    }

    fn with(&self, other: &Area) -> Area {
        Area {
            x0: self.x0.min(other.x0),
            y0: self.y0.min(other.y0),
            x1: self.x1.max(other.x1),
            y1: self.y1.max(other.y1),
        }
    }

    /// What of this rectangle lies inside another; none where nothing does.
    fn within(&self, other: &Area) -> Option<Area> {
        let area = Area {
            x0: self.x0.max(other.x0),
            y0: self.y0.max(other.y0),
            x1: self.x1.min(other.x1),
            y1: self.y1.min(other.y1),
        };
        area.sound().then_some(area)
    }

    /// Whether two rectangles stand on one line of text: each shares more than half the
    /// height of the lower of the two.
    fn lined(&self, other: &Area) -> bool {
        let shared = self.y1.min(other.y1) - self.y0.max(other.y0);
        let least = (self.y1 - self.y0).min(other.y1 - other.y0);
        shared > 0.5 * least
    }

    /// Whether two rectangles are drawn as one: they overlap, or they stand on one line of
    /// text and no further apart than `NEAR`.
    fn joins(&self, other: &Area) -> bool {
        let across = self.x0 <= other.x1 && other.x0 <= self.x1;
        let down = self.y0 <= other.y1 && other.y0 <= self.y1;
        if across && down {
            return true;
        }
        let apart = self.x0.max(other.x0) - self.x1.min(other.x1);
        self.lined(other) && apart <= NEAR
    }
}

/// An element whose first tag has been read and whose second has not.
struct Open {
    location: Location,
    /// Whether it is part of the change: written in the range, or inside what is.
    inside: bool,
    /// An artifact that is no part of the change (a page's head, its foot, the rule over
    /// its footnotes): what is open around it does not reach into it.
    barrier: bool,
    /// An equation: what a change set in it is one rectangle to a line.
    formula: bool,
}

/// The elements open in one run of frames: the page's own text, or the frames of one parent.
#[derive(Default)]
struct Stream {
    open: Vec<Open>,
    /// The lowest place in `open` that has closed since this was last set to the most there
    /// is: how a frame knows whether an element that was open at its start closed in it.
    lowest: usize,
}

struct Walk<'a> {
    world: &'a Held,
    source: &'a Source,
    file: FileId,
    range: Range<usize>,
    /// The places in the source already looked up: where each begins and ends, and whether
    /// it is text, whose letters each have a place of their own.
    looked: HashMap<Span, Option<(usize, usize, bool)>>,
    /// The elements that are part of the change.
    inside: HashSet<Location>,
    streams: HashMap<Option<Location>, Stream>,
    /// Whether the page being read may hold any of the change: one drawn as the paper's own
    /// page at its place holds none, and only its tags are read.
    look: bool,
    /// The rectangles found on the page being read; none on the first reading, which only
    /// learns which elements are part of the change.
    found: Option<Vec<Area>>,
    /// The equation that what is being read stands in; none in the text.
    now: Option<Location>,
    /// The equation the rectangle found last stands in.
    last: Option<Location>,
}

impl Walk<'_> {
    /// Where a place of the tried source begins and ends; none for a place of another file,
    /// or of none.
    fn placed(&mut self, span: Span) -> Option<(usize, usize, bool)> {
        if span.id() != Some(self.file) {
            return None;
        }
        if let Some(known) = self.looked.get(&span) {
            return *known;
        }
        let found = self
            .source
            .find(span)
            .map(|node| {
                let range = node.range();
                let text = matches!(node.kind(), SyntaxKind::Text | SyntaxKind::MathText);
                (range.start, range.end, text)
            })
            .or_else(|| {
                self.world
                    .range(span)
                    .map(|range| (range.start, range.end, false))
            });
        self.looked.insert(span, found);
        found
    }

    /// Whether a place of the source lies wholly in the range.
    fn spanned(&mut self, span: Span) -> bool {
        self.placed(span)
            .is_some_and(|(from, to, _)| from >= self.range.start && to <= self.range.end)
    }

    /// Whether an element is written in the range.
    fn written(&mut self, content: &Content) -> bool {
        // The citations Typst sets as one are the change where any of them is.
        if let Some(group) = content.to_packed::<CiteGroup>() {
            return group
                .children
                .iter()
                .any(|child| self.spanned(child.span()));
        }
        // These take the place of the first thing in them.
        if content.is::<ParElem>()
            || content.is::<ListElem>()
            || content.is::<EnumElem>()
            || content.is::<TermsElem>()
        {
            return false;
        }
        self.spanned(content.span())
    }

    /// Whether what stands here is part of the change by what is open around it.
    fn member(&self, key: Option<Location>, parent: bool) -> bool {
        if let Some(stream) = self.streams.get(&key) {
            for one in stream.open.iter().rev() {
                if one.inside {
                    return true;
                }
                if one.barrier {
                    return false;
                }
            }
        }
        parent
    }

    fn starts(&mut self, content: &Content, key: Option<Location>, parent: bool) {
        let Some(location) = content.location() else {
            return;
        };
        let artifact = content.is::<ArtifactElem>();
        let inside = self.inside.contains(&location)
            || (self.look && self.written(content))
            || (!artifact && self.member(key, parent));
        if inside {
            self.inside.insert(location);
        }
        self.streams.entry(key).or_default().open.push(Open {
            location,
            inside,
            barrier: artifact && !inside,
            formula: content.is::<EquationElem>(),
        });
    }

    /// The equation that what stands here is part of: the innermost that is open around it.
    fn formula(&self, key: Option<Location>) -> Option<Location> {
        self.streams
            .get(&key)?
            .open
            .iter()
            .rev()
            .find(|one| one.formula)
            .map(|one| one.location)
    }

    fn ends(&mut self, location: Location, key: Option<Location>) {
        let close = |stream: &mut Stream| -> bool {
            match stream.open.iter().rposition(|one| one.location == location) {
                Some(at) => {
                    stream.open.remove(at);
                    stream.lowest = stream.lowest.min(at);
                    true
                }
                None => false,
            }
        };
        if self.streams.get_mut(&key).is_some_and(close) {
            return;
        }
        // Not open here: closed wherever it is open, so that nothing stays open for good.
        for stream in self.streams.values_mut() {
            if close(stream) {
                return;
            }
        }
    }

    fn push(&mut self, area: Area, clip: Option<&Area>) {
        // In one equation, the signs of a line are one rectangle however far apart.
        let formula = self.now;
        let same = formula.is_some() && formula == self.last;
        let Some(found) = self.found.as_mut() else {
            return;
        };
        let area = match clip {
            Some(clip) => area.within(clip),
            None => Some(area),
        };
        let Some(area) = area.filter(Area::sound) else {
            return;
        };
        // What follows on the same line is the same rectangle, at once.
        match found.last_mut() {
            Some(last) if last.joins(&area) || (same && last.lined(&area)) => {
                *last = last.with(&area);
            }
            _ => found.push(area),
        }
        self.last = formula;
    }

    /// The rectangle of a page that a rectangle of a frame takes: `x` and `y` from the
    /// frame's place, through what the frames around it do to it.
    fn area(ts: Transform, at: Point, x0: f64, y0: f64, x1: f64, y1: f64) -> Area {
        use typst::layout::Abs;
        let corner = |x: f64, y: f64| (at + Point::new(Abs::pt(x), Abs::pt(y))).transform(ts);
        Area::of([
            corner(x0, y0),
            corner(x1, y0),
            corner(x0, y1),
            corner(x1, y1),
        ])
    }

    fn text(
        &mut self,
        at: Point,
        item: &TextItem,
        ts: Transform,
        clip: Option<&Area>,
        member: bool,
    ) {
        let metrics = item.font.metrics();
        // A line of text from the top of its tall letters to the foot of its low ones.
        let top = -metrics.ascender.at(item.size).to_pt();
        let foot = -metrics.descender.at(item.size).to_pt();
        if member {
            let mut area = Self::area(ts, at, 0.0, top, item.width().to_pt(), foot);
            // A tall sign (a sum, the bracket of a matrix) reaches beyond its font's heights.
            let ink = item.bbox();
            let inked = Self::area(
                ts,
                at,
                ink.min.x.to_pt(),
                ink.min.y.to_pt().min(ink.max.y.to_pt()),
                ink.max.x.to_pt(),
                ink.min.y.to_pt().max(ink.max.y.to_pt()),
            );
            if inked.sound() {
                area = area.with(&inked);
            }
            self.push(area, clip);
            return;
        }
        // The letters written in the range, each run of them one rectangle.
        let mut x = 0.0;
        let mut from: Option<f64> = None;
        for glyph in &item.glyphs {
            let (span, offset) = glyph.span;
            let within = self.placed(span).is_some_and(|(start, _, text)| {
                let place = if text {
                    start + usize::from(offset)
                } else {
                    start
                };
                self.range.contains(&place)
            });
            match (within, from) {
                (true, None) => from = Some(x),
                (false, Some(start)) => {
                    self.push(Self::area(ts, at, start, top, x, foot), clip);
                    from = None;
                }
                _ => {}
            }
            x += glyph.x_advance.at(item.size).to_pt();
        }
        if let Some(start) = from {
            self.push(Self::area(ts, at, start, top, x, foot), clip);
        }
    }

    fn frame(
        &mut self,
        frame: &Frame,
        ts: Transform,
        clip: Option<&Area>,
        key: Option<Location>,
        parent: bool,
    ) {
        for (at, item) in frame.items() {
            match item {
                FrameItem::Tag(Tag::Start(content, _)) => self.starts(content, key, parent),
                FrameItem::Tag(Tag::End(location, _, _)) => self.ends(*location, key),
                FrameItem::Link(..) => {}
                FrameItem::Group(group) => {
                    let inner = ts
                        .pre_concat(Transform::translate(at.x, at.y))
                        .pre_concat(group.transform);
                    let Size { x, y } = group.frame.size();
                    let whole = Self::area(inner, Point::zero(), 0.0, 0.0, x.to_pt(), y.to_pt());
                    let clipped = match (group.clip.is_some(), clip) {
                        (false, _) => clip.copied(),
                        (true, None) => Some(whole),
                        // Nothing of it shows: an empty rectangle, which holds nothing.
                        (true, Some(outer)) => Some(whole.within(outer).unwrap_or(Area {
                            x0: 0.0,
                            y0: 0.0,
                            x1: -1.0,
                            y1: -1.0,
                        })),
                    };
                    // A frame of an element set elsewhere is that element's, and is read
                    // with it: a cell that runs over a page holds its own tags, and is its
                    // table's where it stands.
                    let (key, parent, was) = match group.parent {
                        Some(of) => {
                            let own = group.frame.items().take(2).any(|(_, item)| {
                                matches!(item, FrameItem::Tag(Tag::Start(content, _))
                                    if content.location() == Some(of.location))
                            });
                            let inside = self.inside.contains(&of.location)
                                || (own && self.member(key, parent));
                            (Some(of.location), inside, inside)
                        }
                        None => (key, parent, self.member(key, parent)),
                    };
                    let mark = self.found.as_ref().map_or(0, Vec::len);
                    let stream = self.streams.entry(key).or_default();
                    let open = stream.open.len();
                    let before = std::mem::replace(&mut stream.lowest, usize::MAX);
                    self.frame(&group.frame, inner, clipped.as_ref(), key, parent);
                    let stream = self.streams.entry(key).or_default();
                    let kept = stream.lowest >= open;
                    stream.lowest = stream.lowest.min(before);
                    // A frame that is the change from end to end is one rectangle: the least
                    // that holds what is set in it (the frame itself may be wider, as a
                    // line is that ends short, or a page's text is round a narrow table).
                    if was && (parent || kept) && self.look {
                        let all = self.found.as_mut().and_then(|found| {
                            let held = found.get(mark..).filter(|held| !held.is_empty())?;
                            let all = held[1..].iter().fold(held[0], |all, one| all.with(one));
                            found.truncate(mark);
                            Some(all)
                        });
                        if let Some(all) = all {
                            // (Each was cut to what shows of it as it was found.) The
                            // rectangle found last is now one found before this frame.
                            self.last = None;
                            self.now = self.formula(key);
                            self.push(all, None);
                        }
                    }
                }
                _ if !self.look || self.found.is_none() => {}
                FrameItem::Text(text) => {
                    let member = self.member(key, parent);
                    self.now = self.formula(key);
                    self.text(*at, text, ts, clip, member);
                }
                FrameItem::Shape(shape, span) => {
                    if self.member(key, parent) || self.spanned(*span) {
                        self.now = self.formula(key);
                        let held = shape.bbox(true);
                        let area = Self::area(
                            ts,
                            *at,
                            held.min.x.to_pt(),
                            held.min.y.to_pt(),
                            held.max.x.to_pt(),
                            held.max.y.to_pt(),
                        );
                        self.push(area, clip);
                    }
                }
                FrameItem::Image(_, size, span) => {
                    if self.member(key, parent) || self.spanned(*span) {
                        self.now = self.formula(key);
                        let area = Self::area(ts, *at, 0.0, 0.0, size.x.to_pt(), size.y.to_pt());
                        self.push(area, clip);
                    }
                }
            }
        }
    }
}

/// The rectangles of one page drawn as few as they are: those that overlap, and those that
/// stand side by side on a line, as one. In the order of the page, from its top.
fn joined(mut areas: Vec<Area>) -> Vec<Area> {
    let mut at = 0;
    while at < areas.len() {
        let mut grew = false;
        let mut other = at + 1;
        while other < areas.len() {
            if areas[at].joins(&areas[other]) {
                areas[at] = areas[at].with(&areas[other]);
                areas.remove(other);
                grew = true;
            } else {
                other += 1;
            }
        }
        // A rectangle that grew may now reach one it did not reach before.
        if !grew {
            at += 1;
        }
    }
    if areas.len() > MOST {
        let all = areas[1..].iter().fold(areas[0], |held, one| held.with(one));
        areas = vec![all];
    }
    areas.sort_by(|a, b| a.y0.total_cmp(&b.y0).then(a.x0.total_cmp(&b.x0)));
    areas
}

/// Where on the pages of `document` stands what the bytes `range` of the source `file` set:
/// each rectangle with its page, counted from 0, in the order of the pages. `changed` says
/// of each page whether it may hold any of it (a page drawn as the paper's own page at its
/// place holds none). The world holds the source as it was set.
pub(crate) fn areas(
    world: &Held,
    file: FileId,
    range: Range<usize>,
    document: &PagedDocument,
    changed: &[bool],
) -> Vec<(usize, Area)> {
    let Some(source) = world.sources.get(&file) else {
        return Vec::new();
    };
    let mut walk = Walk {
        world,
        source,
        file,
        range,
        looked: HashMap::new(),
        inside: HashSet::new(),
        streams: HashMap::new(),
        look: true,
        found: None,
        now: None,
        last: None,
    };
    // Once to learn which elements are part of the change: a figure that floats to the head
    // of its page is read before the tag that says where it was written.
    for (index, page) in document.pages().iter().enumerate() {
        walk.look = changed.get(index).copied().unwrap_or(true);
        walk.frame(&page.frame, Transform::identity(), None, None, false);
    }
    walk.streams.clear();
    let mut all = Vec::new();
    for (index, page) in document.pages().iter().enumerate() {
        walk.look = changed.get(index).copied().unwrap_or(true);
        walk.found = Some(Vec::new());
        walk.last = None;
        walk.frame(&page.frame, Transform::identity(), None, None, false);
        let found = walk.found.take().unwrap_or_default();
        all.extend(joined(found).into_iter().map(|area| (index, area)));
    }
    all
}

#[cfg(test)]
mod tests {
    use super::{Area, joined};

    fn area(x0: f64, y0: f64, x1: f64, y1: f64) -> Area {
        Area { x0, y0, x1, y1 }
    }

    #[test]
    fn rectangles_that_overlap_or_stand_side_by_side_on_a_line_are_one() {
        // Two words of a line, a hair apart; a word of the line below; a rule far off.
        let found = joined(vec![
            area(10.0, 10.0, 40.0, 22.0),
            area(41.5, 10.0, 80.0, 22.0),
            area(10.0, 24.0, 60.0, 36.0),
            area(200.0, 10.0, 260.0, 11.0),
        ]);
        assert_eq!(
            found,
            vec![
                area(10.0, 10.0, 80.0, 22.0),
                area(200.0, 10.0, 260.0, 11.0),
                area(10.0, 24.0, 60.0, 36.0),
            ]
        );
        // One inside another, and one that reaches two that did not reach each other.
        let found = joined(vec![
            area(0.0, 0.0, 10.0, 10.0),
            area(30.0, 0.0, 40.0, 10.0),
            area(2.0, 2.0, 4.0, 4.0),
            area(9.0, 1.0, 31.0, 9.0),
        ]);
        assert_eq!(found, vec![area(0.0, 0.0, 40.0, 10.0)]);
    }

    #[test]
    fn more_rectangles_than_a_page_is_given_are_the_one_that_holds_them() {
        let many: Vec<Area> = (0..200)
            .map(|at| area(0.0, f64::from(at) * 20.0, 10.0, f64::from(at) * 20.0 + 5.0))
            .collect();
        assert_eq!(joined(many), vec![area(0.0, 0.0, 10.0, 3985.0)]);
    }
}
