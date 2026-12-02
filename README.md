# Who dat link?

This Obsidian plugin shows a small badge on linked headings and blocks. Click the badge to interact with incoming links. Press a button to safely rename the line and update the links.

Features
- **Badges** show the number of incoming links and get bolder when typing at your text cursor position will break a link.
- **Popover** shows incoming links with collapsible groups by note, chips to identify link info, and link hover previews.
- **Rename button** gets you to the appropriate rename dialog and warns when even Obsidian's rename process will break a link.
- **Keyboard access** reaches all the features.
- **CSS classes** let you change the look and by default follow variables that themes can set.

**Mobile:** I use this on Android and iPadOS. It does the job and does no harm, but its unpolished and quirky. If you want to use it on mobile before the de-quirking, then open `manifest.json` and change `"isDesktopOnly"` from `false` to `true`. Happy to take bug reports for whatever you run into.

**Terms and conditions:** Judge not (a plugin's name) lest ye be judged (by your personal-project names). Your use of this product constitutes acceptance of judging ye not and/or holding thy snark. Remedy for violating this TOC includes but is not limited to seeing ye judged right back.

**Contact:** Tell me anything (relevant). Open an [issue](https://github.com/dawn-i/block-links/issues) here on GitHub.

**Let's do this.** To get this plugin into your vault, you can either:
- Install the [BRAT community plugin](https://community.obsidian.md/plugins/obsidian42-brat) and give it the link to this GitHub repository.
- Download these three files: `main.js`, `manifest.json`, and `styles.css`. Put them in a folder named exactly `block-links`. Put that folder in your vault's plugins folder so that you have this: `...\NAME OF YOUR VAULT\.obsidian\plugins\block-links\` with the three files in there. Open or reload your vault, go to `Settings > Community plugins`, and enable the plugin called `Who dat link?`.

---

Limitations unknown
- I have no idea if this works with Canvas links. Canvas can link to things, right? Or not? Shows what I know.
- I added roles and labels for screen readers before making the plugin public, but I've not yet tested. I'll make fixing reported bugs for this a priority. Let me know.

Limitations known
- The rename button is based on Obsidian's English-language setting. Everyone else, tough luck! Temporarily anyway. Multilanguage support is very doable; I've just not do-ed it yet.
- The rename button may break with an Obsidian update. So, I'm not a programmer. My path to renaming is the best I can figure. But it's no way to run a train station. Should Obsidian change its undocumented ways to where I can't find a way in, then bye-bye button. All else would remain well. But sadder. Longing for a button of days gone by.

Settings
- `Settings > Hotkeys > Who dat link?: Show incoming links under cursor`
	- The command opens the popover
	- Get it from the command palette or give it a keyboard shortcut.
- `Settings > Page preview > Who dat link?`
	- The toggle there is for this plugin and won't affect your other Page preview settings.
	- When the Page preview core plugin is enabled, you can hover links in the popover to preview the note, starting at the line that the link is on.
- That's all. The plugin doesn't have its own settings tab. It travels light.