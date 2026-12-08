<a href="README.md"><img src="docs/images/flag-fr.svg" width="24" height="16" alt=""> Version française</a>

# Un pas après l’autre

What would you like to make time for this week? Start with one sentence about what matters to you, then choose one small action you can take today.

**[Open the app](https://jlegac.github.io/onestepafteranother/)** · [User guide (French)](https://github.com/JLEGAC/onestepafteranother/wiki)

## Try a first step

1. Open **Vision** and describe the direction you want to take. Add values or qualities if you like.
2. Create an identity, such as “I make time to write”. Add a pillar (“Writing”) and a goal (“Finish my first scene”).
3. Expand the goal, add a step and break it into a small action: “Write three opening lines”.
4. Plan it for this week or leave it in your reserve. Your habits and victories help you see the progress you have made.

The app runs without an account and works offline after it has cached the first visit. Export a JSON backup from your profile or use your own Dropbox. Your language choice is saved on this device. Changing it does not translate your writing.

## About the project

A big thank you to my wife, **Délia Le Gac**, who started this project. Discover her articles, books and tools at [Un pas après l’autre](https://unpasapreslautre.fr/).

[Install the app](https://jlegac.github.io/onestepafteranother/?installer=1) · [Report a bug](https://github.com/JLEGAC/onestepafteranother/issues/new?template=bug.yml) · [Security contact](SECURITY.md) · [Terms of reuse](LICENSE.md)

## Local development

With Node.js 24, run `npm ci`, `npm run check`, `npm test` and `npm run build`. Serve the resulting folder with `python3 -m http.server 4173 --directory _site`. For browser tests, install Chromium with `npx playwright install --with-deps chromium`, then run `npm run test:browser`.
