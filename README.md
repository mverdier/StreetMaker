# Street Maker

Street Maker allows anyone to draw a new road layout onto a satellite view of their neighbourhood, straight from a web interface.

Specifically targeted at urbanists, bicycle infrastructure advocates, or people who wish to see a change in their city, we want to enable people to offer a new view of what their street and city could be.

To do so, they can use drawing tools to apply new infrastructure over the existing landscape, using several tools.

You can find it running over at https://streetmaker.app/

---
## Contributors

### Preface

For anyone interested in contributing, thank you! It means a lot. And I'm very sorry about the mess. I'm a backend Java engineer by trade, so front-end, and Typescript, are not typically my fields of expertise. I'm not super familiar with the standards of clean infrastructure in that specific world.

The "central point" of the app is `src/RoadEditor.ts`, it orchestrates the tools and handles the main drawing logic. However messy it is, it's the best spot to get started understanding how everything works.

To run the project (after having imported everything via node, `npm install` I think), you can run `nopm run dev` in the top-level directory, which should run the app on `http://localhost:5173/`. It's been months since I set this up so I'm a bit rusty on whether I have all the steps covered, feel free to add any relevant details.

## Adding infrastructure

The centre node of infrastructure is over in `src/config/Infrastructure.ts`. This is where infrastructure types are listed, categorised, and defined.

The rendering styles for each type of infrastructure are defined over in the `src/map/styles/` directory, in `PointStyles.ts`, `PolygonStyles.ts`, and `RoadLineStyles.ts`.

### Adding lines or polygons

If your line of polygon infrastructure is "basic" (just the basic settings of width, colour, and smoothness), you don't need to do any more than adding its configuration in `Infrastructure.ts`.

If it has more details (think for example the tram tracks lines, which feature additional layers for rendering the tracks), you'll need to fiddle with the appropriate style file. The only example I have is the tram tracks, but everything will be very specific to each scenario, so feel free to reach out.

### Adding point infrastructure

There is a little more work involved with adding points. First, you need an SVG file to add to `resources/single_points/`. Make sure to keep these in the snail_case format.

After that, the main points of interest are, again, `Infrastructure.ts`, `map/styles/PointStyles.ts`, and `utils/IconGenerator.ts`. If your point is white without outlines (markings, usually), you'll also want to add it to the `NEEDS_BACKGROUND_TYPES` set in `ui/PointPreview.ts`.

If you are sourcing your SVG online, make sure that:
- it is under a license that allows this.
- you add the appropriate licensing to `index.html`, in the "Credits" part of `#settings-panel`
- you save it under a `snake_case_source.svg` name, such as `road_marking_pedestrian_svgrepo.svg`. No need for the source to be hyper specific, just clear enough that we can identify where it is from.

You can look at commit 8694beb5 for a comprehensive example of the above.

## Adding features and functionalities

In general, I try to keep my files ordered as follows:
- `config` for configuration files
- `map` for visual map elements, and elements that interact with the canvas and its elements
- `map/styles` for specific rendering styles on the canvas
- `ui` for UI elements, panels, controls, etc
- `utils` for utility modules

As of right now, I have a lot of things in `RoadEditor.ts` that should really be moved to other places, it's on my radar and will make things more digestible in the future, as there is a good amount of entanglement between it and all the other modules for the time being.

---

As a note: I was working on this for about a month by the time I realised I should really put it on git repo., hence the massive first commit. But that commit really came in when I had managed to organise my code enough for me to feel good about it. 
