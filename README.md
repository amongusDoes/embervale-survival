# Embervale: Frontier Survival

A progression-based 2D survival & sandbox builder game featuring **Nano Banana 3** illustrated visuals and automated **GitHub Actions** testing and deployment to **GitHub Pages**.

## Features
- **4 Progression Eras**: Castaway -> Homesteader -> Crystal Seeker -> Frontier Architect.
- **Survival Vitals & Day/Night Cycle**: Manage Health, Hunger, and Warmth across Dawn, Day, Dusk, and Night. Stay near a Campfire or Crystal Beacon to ward off Shadow Wisps.
- **Sandbox Building**: Place Campfires, Timber Walls, Workshops, Berry Planters, and Crystal Beacons directly on the 24x18 frontier grid.
- **Crafting & Upgrades**: Forge Stone Axes, Stone & Iron Pickaxes, Aether Lanterns, and Ember Blades.
- **Nano Banana 3 Visuals**: Custom-generated world, basecamp, crystal cavern, and explorer illustrations in `assets/`.
- **GitHub Actions CI/CD**: Every push to `main` runs `npm test` (`node --test`), verifies all visual assets, and deploys to GitHub Pages.

## Local Development
```bash
npm test
npx serve .
```
