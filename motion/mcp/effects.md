# After Effects effect guidance for agents

This guide contains curated visual cues and usage notes for selected effects across several categories. The Stylize section covers the 15 first-party effects in Adobe's [Stylize reference](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html). Use the listed match names as lookup hints and confirm them against the installed host. Adobe also lists bundled CC effects on that page.

## How an agent should use this guide

1. Describe the visual result in the reference. Search by the cues in the table below. Several effects may produce a similar look.
2. Call `motion_ae_inspect` with `section: "effects"` and a name query. Use the `matchName` returned by the current host. This guide's match names are verified for AE 27.0.
3. Call `motion_ae_add_effect` on the target layer. Then inspect `path: ["ADBE Effect Parade", effectIndex]` to get the exact controls and their property paths.
4. Change supported controls with `motion_ae_set_property`, render a review frame, and compare it with the reference. Do not assume an effect alone recreates motion. Build timing, masks, shapes, cameras, and keyframes separately.

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Painted, pointillist texture | [Brush Strokes](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#brush_strokes_effect) | `ADBE Brush Strokes` | Breaks an image into strokes. Start with Brush Size, Stroke Length, Stroke Density, and Paint Surface. It can change alpha and paint across mask edges. |
| Simplified fill with outlines | [Cartoon](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#cartoon_effect) | `ADBE Cartoonify` | Smooths detail, reduces color variation, and draws edges. Tune Render, Detail Radius/Threshold, Fill shading, then Edge width and opacity. |
| Raised edges while keeping color | [Color Emboss](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#color_emboss_effect) | `ADBE Color Emboss` | Adds embossed relief without removing the image's colors. Inspect its live controls before setting values. |
| Hand-painted contour smears | [Contour Paint](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html) | `ADBE Contour Paint` | Follows detected edges to smear pixels and optionally reduce colors to flat fills. Start with Contour Smearing and Color Reduction. An external edge map can guide the flow. |
| Monochrome raised edges | [Emboss](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#emboss_effect) | `ADBE Emboss` | Emphasizes edges as shaded relief and suppresses color. Tune Direction, Relief, Contrast, and Blend With Original. |
| Sketch-like outlines | [Find Edges](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#find_edges_effect) | `ADBE Find Edges` | Extracts contrast boundaries. Invert swaps dark-on-light for light-on-dark; Blend With Original mixes the source back in. |
| Bloom, luminous text or highlights | [Glow](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#glow_effect) | `ADBE Glo2` | Blooms bright pixels or alpha edges. Tune Glow Based On, Threshold, Radius, Intensity, and Composite Original. Review at Best quality. |
| Pixelated blocks | [Mosaic](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#mosaic_effect) | `ADBE Mosaic` | Replaces regions with solid tiles. Set Horizontal/Vertical Blocks; animate counts for a reveal or use it to conceal detail. |
| Repeated or mirrored image edges | [Motion Tile](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#motion_tile_effect) | `ADBE Tile` | Repeats source imagery. Tune Output Width/Height and Mirror Edges to extend a moving layer without empty borders. |
| Flat color bands | [Posterize](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#posterize_effect) | `ADBE Posterize` | Cuts continuous tones into discrete levels. `Level` controls the number of tonal steps per channel. |
| Weathered or eroded alpha edges | [Roughen Edges](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#roughen_edges_effect) | `ADBE Roughen Edges` | Disturbs a layer's alpha boundary. Start with Border, Edge Sharpness, Fractal Influence, Scale, and Evolution. Animate Evolution for smooth change. |
| Pixel smear or soft breakup | [Scatter](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#scatter_effect) | `ADBE Scatter` | Redistributes pixels near their starting positions. Grain controls direction; Scatter Randomness can change the pattern each frame. |
| Repeating flashes or cuts | [Strobe Light](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#strobe_light_effect) | `ADBE Strobe` | Periodically changes color or transparency. Set Strobe Duration, Period, and operation. Preview timing frame by frame. |
| Relief from another layer's texture | [Texturize](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#texturize_effect) | `ADBE Texturize` | Uses a second layer as a texture source. Inspect Texture Layer, Light Direction, Texture Contrast, and Texture Placement. |
| Hard black-and-white silhouette | [Threshold](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/stylize-effects.html#threshold_effect) | `ADBE Threshold2` | Maps values above a cutoff to white and below it to black. Animate the cutoff for a graphic reveal. |

## Blur & Sharpen

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Soft background or frosted glass | [Gaussian Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Gaussian Blur 2` | Softens an image evenly. Inspect Blurriness and Repeat Edge Pixels before using it under a glass panel. |
| Quick softening | [Fast Box Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Box Blur2` | Creates broad blur with adjustable iterations. Useful for large backgrounds; inspect Blur Radius, Iterations and Repeat Edge Pixels. |
| Depth of field and bokeh | [Camera Lens Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Camera Lens Blur` | Simulates lens focus and shaped highlights. Use a blur map when different parts need different focus. |
| Speed streaks | [Directional Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Motion Blur` | Blurs along one angle. Animate Blur Length for a fast move, then bring it back to zero. |
| Spin or zoom streaks | [Radial Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Radial Blur` | Blurs around a center. Choose Spin or Zoom and inspect Amount and Center. |
| Soft skin or flat color areas | [Bilateral Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Bilateral` | Smooths similar regions while keeping strong boundaries. Inspect Radius and Threshold. |
| Crisper detail | [Sharpen](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Sharpen` | Boosts contrast around edges. Use restrained values to avoid halos. |
| Detailed edge contrast | [Unsharp Mask](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Unsharp Mask2` | Sharpens by contrasting a blurred copy with the source. Inspect Amount, Radius and Threshold. |
| Depth from a control layer | [Compound Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Compound Blur` | Varies blur using another layer as a blur map. Check source-layer alignment. |
| Smooth surfaces with retained outlines | [Smart Blur](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/blur-sharpen-effects.html) | `ADBE Smart Blur` | Reduces detail while preserving edges. Inspect Radius, Threshold and Mode. |

## Distort

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Glass refraction or heat distortion | [Displacement Map](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Displacement Map` | Uses another layer to push pixels. Inspect the map layer, horizontal and vertical channels, and displacement amounts. |
| Organic liquid or cloth movement | [Turbulent Displace](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Turbulent Displace` | Warps pixels with animated turbulence. Inspect Amount, Size, Complexity and Evolution. |
| Screen replacement | [Corner Pin](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Corner Pin` | Moves four corners to fit a flat surface. Track or animate the corners and check perspective. |
| Flexible surface bending | [Mesh Warp](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE MESH WARP` | Moves mesh points to reshape footage. Keep mesh density manageable for editing. |
| Lens bulge or pulse | [Bulge](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Bulge` | Expands or compresses a circular area. Inspect center, radius and bulge height. |
| Lens curvature | [Optics Compensation](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Optics Compensation` | Adds or removes barrel-like lens distortion. Check the field of view and edge behavior. |
| Circular mapping | [Polar Coordinates](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Polar Coordinates` | Maps a rectangular image into polar space or back. Useful for radial graphics. |
| Water-like rings | [Ripple](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Ripple` | Adds circular waves around a point. Inspect radius, frequency and wave height. |
| Traveling waves | [Wave Warp](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE Wave Warp` | Makes repeating waves. Inspect Wave Type, Height, Width, Direction and Speed. |
| Footage stabilization | [Warp Stabilizer](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/distort-effects.html) | `ADBE SubspaceStabilizer` | Analyzes shaky footage to smooth camera movement. It is a repair tool with an analysis step, not a decorative style effect. |

## Generate

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Single-color silhouette | [Fill](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Fill` | Recolors the opaque pixels of a layer. Useful for consistent icon or text color. |
| Soft multi-color field | [4-Color Gradient](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE 4ColorGradient` | Blends four colors from four points. Animate color points slowly for a moving background. |
| Two-color gradient | [Gradient Ramp](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Ramp` | Creates a linear or radial ramp. Inspect start and end points, colors and ramp shape. |
| Procedural pattern | [Fractal](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Fractal` | Generates mathematical detail. Inspect fractal type, magnification and color controls. |
| Technical line background | [Grid](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Grid` | Draws a repeatable grid. Inspect spacing, border width, color and blending mode. |
| Laser or light connector | [Beam](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Laser` | Draws a beam between start and end points. Animate the endpoints or length. |
| Music-reactive line | [Audio Spectrum](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE AudSpect` | Displays frequencies from an audio layer along a path. Verify that the correct audio layer and range are selected. |
| Visible sound amplitude | [Audio Waveform](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE AudWave` | Draws an amplitude waveform from audio. Inspect audio source, path and thickness. |
| Draw-on path | [Stroke](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Stroke` | Paints along masks on a layer. Animate End for a line reveal. |
| Hand-drawn mark | [Write-on](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Write-on` | Paints a trail at an animated brush position. Inspect brush size, hardness and paint style. |
| Bright light artifact | [Lens Flare](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/generate-effects.html) | `ADBE Lens Flare` | Simulates lens flare from a light point. Use selectively and match scene lighting. |

## Noise & Grain

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Clouds, smoke or matte texture | [Fractal Noise](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `ADBE Fractal Noise` | Generates layered noise. Inspect Fractal Type, Contrast, Brightness, Scale and Evolution. |
| Organic animated texture | [Turbulent Noise](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `ADBE AIF Perlin Noise 3D` | Creates fractal-like noise with turbulence controls. Animate Evolution for a moving surface. |
| Fine film grain | [Noise](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `ADBE Noise2` | Adds random pixel variation. Keep it subtle and check at final resolution. |
| Film grain character | [Add Grain](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `VISINF Grain Implant` | Adds sampled grain to footage. Inspect viewing mode, intensity, size and color. |
| Denoise footage | [Remove Grain](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `VISINF Grain Removal` | Reduces noise from footage before grading or keying. Review fine detail for over-smoothing. |
| Match inserted footage | [Match Grain](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `VISINF Grain Duplication` | Uses grain characteristics from a source layer so composites feel consistent. |
| Reduce small blemishes | [Dust & Scratches](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html) | `ADBE Dust & Scratches` | Smooths isolated defects. Balance Radius and Threshold against lost detail. |

## Perspective

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Layer elevation | [Drop Shadow](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/perspective-effects.html) | `ADBE Drop Shadow` | Adds a shadow behind a layer. Tune opacity, direction, distance and softness. |
| Raised alpha edges | [Bevel Alpha](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/perspective-effects.html) | `ADBE Bevel Alpha` | Adds highlights and shadows along transparent edges. Best on text or shapes with clear alpha. |
| Relief along image boundaries | [Bevel Edges](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/perspective-effects.html) | `ADBE Bevel Edges` | Adds a beveled edge around the layer. Inspect thickness and light angle. |
| Long perspective shadow | [Radial Shadow](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/perspective-effects.html) | `ADBE Radial Shadow` | Projects shadow from a point. Useful for graphic depth; inspect light source, distance and softness. |

## Transition

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Directional reveal | [Linear Wipe](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/transition-effects.html) | `ADBE Linear Wipe` | Reveals a layer across a straight edge. Animate Transition Completion and set Wipe Angle and Feather. |
| Textured reveal | [Gradient Wipe](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/transition-effects.html) | `ADBE Gradient Wipe` | Uses a grayscale layer as the reveal map. Align the map, animate Transition Completion and tune Softness. |
| Circular reveal | [Radial Wipe](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/transition-effects.html) | `ADBE Radial Wipe` | Reveals around a center. Inspect direction, start angle, completion and feather. |
| Striped reveal | [Venetian Blinds](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/transition-effects.html) | `ADBE Venetian Blinds` | Alternates narrow strips. Animate Transition Completion and inspect Width and Direction. |
| Pixel-block breakup | [Block Dissolve](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/transition-effects.html) | `ADBE Block Dissolve` | Reveals or hides a layer through blocks. Adjust block dimensions and transition completion. |
| Aperture reveal | [Iris Wipe](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/transition-effects.html) | `ADBE IRIS_WIPE` | Opens or closes an iris shape. Inspect center, shape, points, completion and feather. |

## Matte and Channel

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Tighten matte edge | [Simple Choker](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/matte-effects.html) | `ADBE Simple Choker` | Shrinks or expands alpha edges. Use small values while checking fine detail. |
| Refine uneven matte | [Matte Choker](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/matte-effects.html) | `ADBE Matte Choker` | Tightens and softens alpha boundaries. Adjust choke and softness after keying. |
| Use another layer as alpha | [Set Matte](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/channel-effects.html) | `ADBE Set Matte3` | Takes a matte from a separate layer. Verify source layer, channel and invert setting. |
| Negative colors or channels | [Invert](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/channel-effects.html) | `ADBE Invert` | Inverts selected color or alpha channels. Inspect which channel is affected. |
| Reassign RGBA channels | [Shift Channels](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/channel-effects.html) | `ADBE Shift Channels` | Routes channels into new outputs. Useful for matte extraction and channel repair. |
| Clean fringe around alpha | [Remove Color Matting](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/channel-effects.html) | `ADBE Remove Color Matting` | Removes color contamination from transparent edges. Preview on the final background. |
| Grow or shrink bright areas | [Minimax](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/channel-effects.html) | `ADBE Minimax` | Applies minimum or maximum filtering. Useful for matte expansion or contraction. |

## Simulation

| Visual cue | Effect | AE 27.0 match name | Use and first controls to inspect |
| --- | --- | --- | --- |
| Custom particle field | [Particle Playground](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/simulation-effects.html) | `ADBE Playgnd` | Generates particles from emitters and forces. Inspect birth rate, lifespan, velocity and gravity. |
| Break into fragments | [Shatter](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/simulation-effects.html) | `APC Shatter` | Breaks a layer into pieces under force. Inspect shape, force position, strength and physics. |
| Many animated tiles | [Card Dance](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/simulation-effects.html) | `APC CardDanceCam` | Splits a layer into cards controlled by a gradient layer. Useful for tile flips and waves. |
| Bubbles and flow | [Foam](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/simulation-effects.html) | `APC Foam` | Simulates floating bubbles. Inspect producer, particle size, velocity and flow. |

## Scope and source

Adobe's page also names CC Block Load, CC Burn Film, CC Glass, CC Kaleida, CC Mr. Smoothie, CC Plastic, CC RepeTile, CC Threshold, and CC Threshold RGB. Their names alone are insufficient to recommend settings. Consult [Adobe's Cycore page](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/cycore-plugins.html) and inspect the installed controls before using them. The installed effect list may differ by AE version and third-party plugins.

For broader help topics, see [`knowledge/adobe-ae-desktop.json`](knowledge/adobe-ae-desktop.json), generated by [`scripts/scrape-adobe-ae-docs.py`](../../scripts/scrape-adobe-ae-docs.py). It indexes article titles, section headings, and original URLs. Read the linked Adobe article for full instructions.
