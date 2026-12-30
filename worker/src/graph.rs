//! A diagram with its nodes where the reader has moved them, and where its nodes and its
//! edges stand on the page (release 0.5, step 17; open decisions #350, point 8, and #193).
//!
//! A reader who drags a variable of a causal graph changes no script. The view names the
//! place of every node on the grid of `g.plot(at:)`, and the kept plot is drawn with those
//! places in the room of its own: the engine lays it out exactly as it lays out a script
//! that writes them, so the figure shown is the figure the statement **Copy as Zeff** gives
//! will draw. Nothing of the layout is worked out here. What is read back for the interface
//! is the engine's own drawing: the outline of each node, the line of each edge, and the
//! step of the grid, which is the engine's rule (`zeff_plot::placed::place_at`) at the size
//! of type the engine chose for the page.
use std::rc::Rc;

use zeff_core::value::{Plot, PlotTheme, ThemeMode, ThemeName};
use zeff_plot::drawing::{Drawing, Primitive, Step};
use zeff_plot::graph::GraphForm;
use zeff_plot::layout::Theme;
use zeff_plot::placed::{Measure, outline_size};

/// `plot` with each node of its diagram at the place `at` gives it, or why it cannot be:
/// a plot that draws no diagram has no node to place, and a list that is not as long as
/// the graph leaves a node with no place.
pub fn moved(plot: &Plot, at: &[(f64, f64)]) -> Result<Plot, String> {
    let Some(diagram) = plot.diagram.as_ref() else {
        return Err(
            "this plot draws no diagram, and `at` of a view places the nodes of one".to_string(),
        );
    };
    let nodes = zeff_plot::scene::form_of(diagram).nodes.len();
    if at.len() != nodes {
        return Err(format!(
            "`at` of a view places every node of the diagram: this one has {nodes}, and {} are placed",
            at.len()
        ));
    }
    let mut placed = (**diagram).clone();
    placed.at = Some(at.to_vec());
    let mut next = plot.clone();
    next.diagram = Some(Rc::new(placed));
    Ok(next)
}

/// A length or a place as JSON.
fn number(value: f64) -> String {
    if value.is_finite() {
        format!("{value}")
    } else {
        "null".to_string()
    }
}

/// The line of an edge as the path data of an SVG, in points.
fn path(steps: &[Step]) -> String {
    let mut data: Vec<String> = Vec::new();
    for step in steps {
        data.push(match *step {
            Step::Move(to) => format!("M{} {}", number(to.0), number(to.1)),
            Step::Line(to) => format!("L{} {}", number(to.0), number(to.1)),
            Step::Curve(first, second, to) => format!(
                "C{} {} {} {} {} {}",
                number(first.0),
                number(first.1),
                number(second.0),
                number(second.1),
                number(to.0),
                number(to.1)
            ),
            Step::Arc {
                radii,
                turn,
                larger,
                clockwise,
                to,
            } => format!(
                "A{} {} {} {} {} {} {}",
                number(radii.0),
                number(radii.1),
                number(turn),
                u8::from(larger),
                u8::from(clockwise),
                number(to.0),
                number(to.1)
            ),
            Step::Close => "Z".to_string(),
        });
    }
    data.join(" ")
}

/// The outline of the node named `name` in a drawing: its left, its top, its width and its
/// height, in points. A box is a rectangle, and an ellipse two half turns from its left.
fn outline(drawing: &Drawing, name: &str) -> Option<(f64, f64, f64, f64)> {
    drawing
        .items
        .iter()
        .filter(|item| item.name.as_deref() == Some(name))
        .find_map(|item| match &item.primitive {
            Primitive::Rectangle {
                at, width, height, ..
            } => Some((at.0, at.1, *width, *height)),
            Primitive::Path { steps, .. } => match steps.as_slice() {
                [Step::Move(left), Step::Arc { radii, .. }, ..] => {
                    Some((left.0, left.1 - radii.1, 2.0 * radii.0, 2.0 * radii.1))
                }
                _ => None,
            },
            _ => None,
        })
}

/// The size of the type the labels of the nodes are drawn in.
fn type_size(drawing: &Drawing, form: &GraphForm) -> Option<f64> {
    let names: Vec<String> = form.nodes.iter().map(|node| node.name()).collect();
    drawing.items.iter().find_map(|item| {
        let name = item.name.as_ref()?;
        if !names.contains(name) {
            return None;
        }
        match &item.primitive {
            Primitive::Text { spans, .. } => spans.first().map(|span| span.size),
            _ => None,
        }
    })
}

/// Where the diagram of `shown` stands on a page of `width` by `height` points, as JSON, or
/// `None` for a plot that draws none or one the page cannot take: `nodes`, the outline of
/// each node in the order of the graph (`left`, `top`, `width`, `height`, in points from the
/// top left corner of the page); `edges`, the line of each edge in the order of the graph,
/// as the path data of an SVG; `step`, the step of the grid of `at:` across and down, in
/// points at the size the diagram is drawn; `at`, the column and the row of each node on
/// that grid, which are the places the plot gives where it gives them, and otherwise the
/// places the layout chose, counted from the node furthest left and the node furthest up;
/// and `placed`, whether `script`, the plot as its script made it, places its nodes itself.
pub fn stands(
    script: &Plot,
    shown: &Plot,
    (width, height): (f64, f64),
    theme: Option<ThemeName>,
    mode: Option<ThemeMode>,
) -> Option<String> {
    let diagram = shown.diagram.as_ref()?;
    let form = zeff_plot::scene::form_of(diagram);
    let drawing = zeff_plot::figure::drawing_at(shown, width, height, theme, mode).ok()?;
    let outlines: Vec<(f64, f64, f64, f64)> = form
        .nodes
        .iter()
        .map(|node| outline(&drawing, &node.name()))
        .collect::<Option<Vec<_>>>()?;
    // The step of the grid, by the engine's rule: the widest node and the gap between
    // neighbours across, the tallest and the gap between layers down, the gaps those of the
    // size of the type, or the script's millimetres made smaller as the type was.
    let size = type_size(&drawing, &form)?;
    let mut measure = Measure::at(size);
    if let Some((layers, nodes)) = diagram.spacing {
        // The theme the figure is drawn in, chosen as the engine chooses it.
        let label = Theme::of(&match theme {
            Some(name) => PlotTheme {
                name,
                base_size: None,
                mode: mode.unwrap_or_default(),
            },
            None => PlotTheme {
                mode: mode.unwrap_or(shown.theme.mode),
                ..shown.theme
            },
        })
        .label_size;
        const POINTS_TO_A_MILLIMETRE: f64 = 72.0 / 25.4;
        measure.layer_gap = layers * POINTS_TO_A_MILLIMETRE * size / label;
        measure.node_gap = nodes * POINTS_TO_A_MILLIMETRE * size / label;
    }
    let sizes: Vec<(f64, f64)> = form
        .nodes
        .iter()
        .map(|node| outline_size(node.shape, &node.label, &measure))
        .collect();
    let widest = sizes.iter().map(|size| size.0).fold(0.0, f64::max);
    let tallest = sizes.iter().map(|size| size.1).fold(0.0, f64::max);
    let step = (widest + measure.node_gap, tallest + measure.layer_gap);
    let at: Vec<(f64, f64)> = match &diagram.at {
        Some(at) => at.clone(),
        None => {
            let centres: Vec<(f64, f64)> = outlines
                .iter()
                .map(|(left, top, width, height)| (left + width / 2.0, top + height / 2.0))
                .collect();
            let first = (
                centres
                    .iter()
                    .map(|centre| centre.0)
                    .fold(f64::INFINITY, f64::min),
                centres
                    .iter()
                    .map(|centre| centre.1)
                    .fold(f64::INFINITY, f64::min),
            );
            centres
                .iter()
                .map(|centre| ((centre.0 - first.0) / step.0, (centre.1 - first.1) / step.1))
                .collect()
        }
    };
    let nodes: Vec<String> = outlines
        .iter()
        .map(|(left, top, width, height)| {
            format!(
                "{{\"left\": {}, \"top\": {}, \"width\": {}, \"height\": {}}}",
                number(*left),
                number(*top),
                number(*width),
                number(*height)
            )
        })
        .collect();
    let edges: Vec<String> = (0..form.edges.len())
        .map(|edge| {
            let name = form.edge_name(edge);
            let line = drawing
                .items
                .iter()
                .filter(|item| item.name.as_deref() == Some(name.as_str()))
                .find_map(|item| match &item.primitive {
                    Primitive::Path { steps, .. } => Some(path(steps)),
                    _ => None,
                })
                .unwrap_or_default();
            zeff_diagnostics::json_string(&line)
        })
        .collect();
    let places: Vec<String> = at
        .iter()
        .map(|(column, row)| format!("[{}, {}]", number(*column), number(*row)))
        .collect();
    Some(format!(
        "{{\"nodes\": [{}], \"edges\": [{}], \"step\": [{}, {}], \"at\": [{}], \"placed\": {}}}",
        nodes.join(", "),
        edges.join(", "),
        number(step.0),
        number(step.1),
        places.join(", "),
        script
            .diagram
            .as_ref()
            .is_some_and(|diagram| diagram.at.is_some())
    ))
}
