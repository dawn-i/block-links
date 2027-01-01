# Who dat link?

## About

### Summary

This Obsidian plugin shows a small badge (`↩ 2`) on linked headings and blocks. Click it to interact with the links. Press a button to safely rename the destination and update the links.

### Features

- **Badges** show the number of incoming links. They get bolder when your text cursor is on a line where typing could break a link.
- **Popover** shows all incoming links, hover previews, and little context markers. Click to go directly to the source of any link.
- **Rename button** takes you to the appropriate rename dialog. It warns you when even Obsidian's rename process will break a link.
- **Keyboard access** reaches all features.
- **CSS classes** let you change the look. By default, they use styles that themes set.

### Terms and conditions

Judge not a plugin's name lest ye be judged by thy personal-project names. Use of this plugin constitutes acceptance of judging ye not and/or holding thy snark. Remedy for violation includes but is not limited to judging ye right back.

## Let's do this

### Install

To get this plugin into your vault, you can either:
- Install the [BRAT community plugin](https://community.obsidian.md/plugins/obsidian42-brat) and give it the link to this GitHub repository.
- Download these three files: `main.js`, `manifest.json`, and `styles.css`. Put them in a folder named exactly `block-links`. Put that folder in your vault's plugins folder so that you have this: `..\NAME OF YOUR VAULT\.obsidian\plugins\block-links\` with the three files in there. Open or reload your vault, go to `Settings > Community plugins`, and enable the plugin called `Who dat link?`.

### Settings

- `Settings > Hotkeys > Who dat link?: Show incoming links under cursor`
	- This command opens the popover.
	- You can give it a keyboard shortcut, get it from the command palette, or click the badges.
- `Settings > Page preview > Who dat link?`
	- This toggle is for this plugin and won't affect your other Page preview settings.
	- When the Page preview core plugin is enabled, you can hover backlinks in the popover to preview the exact link location in the other note.

That's all. The plugin doesn't have a settings tab. It travels light.

## Contact

Tell me anything (relevant). Open an [issue](https://github.com/dawn-i/block-links/issues) here or use the GitHub email link.

## Contribute

Human contributions welcome. I'm unlikely to review AI-generated code, since this little plugin is at a level that basic human-generated code can easily manage. Instead of vibe coding a pull request, please let me know the thing you want, and I or another human can take a look. AI is a great tool; so is HI. HI is the right tool for this job.

License: MIT

---

## Limitations

### Limitations unknown

- I added info for screen readers but haven't tested it yet. Fixing reported bugs for this will be a priority. Let me know.
- I have no idea if this works with Canvas links. Canvas can link to things, right? Or not? Shows what I know.
- I use this plugin on Windows, Android, and iPad. Maybe the interface works well on Mac and iPhone, maybe it doesn't.
- There are so many community themes these days! I don't expect incompatible functionality, but there will probably be cosmetic issues that CSS could fix.

### Limitations known

- An Obsidian update could break the rename button in some or all languages. The thing is, I'm not a coder. My renaming and language functions rely on undocumented stuff. That is, I took guesses and got lucky. This is no way to run a train station. Should Obsidian make a change that I can't guess, then bye-bye button. All else would remain well. But sadder. Longing for a button of days gone by.
- The plugin does nada in the Read view. It's founding charter was to watch my back while editing. I haven't begun to look into the markdown post-processing it would need for Read. (Kindly reference "I'm not a coder" above.)
- The incoming-links list doesn't track links in footnotes. They seem rare enough to not bother investigating how to include them. They also seem hard to do. (By the way, I'm not a coder.)

### Obsidian's limitations addressed by this plugin

In default Obsidian...

- Typing to rename headings and block IDs silently breaks the links to them.
- The editor does not tell you which headings and blocks have incoming links.
- Renaming through the command palette or context menu is easy to forget to do, or to know when to do.
- Searching to identify or back-follow the links disrupts flow. Not searching risks breaking links.
- When a line has an incoming heading link and block link (yeah, it can happen), Obsidian's rename process isn't clear that you're renaming only one kind and may silently break the other kind.

### Obsidian's limitations not addressed by this plugin

Pardon my jargon.

- Persisting orphan window keeps mouse focus.
- Nested hover popover jumps to top left of window.
- Renaming a same-note block link jumps to the link.
- Nested-path heading links can't be renamed via dialog, e.g., `[[note1#h1#h2]]`.
- For same-name headings, Obsidian links `[[note#dup]]` to the first positioned of them regardless of their heading levels. The only way to link to a later `dup` is via a heading path, if it has one. However, modal-renaming any later `dup` renames links to the first `dup` and changes their destination to the newly renamed heading.
- Same-name block IDs do the same but to last positioned instead of first.
