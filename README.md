# ReplyGuy

Chrome extension that adds AI-powered reply suggestions to X/Twitter posts using Claude.

## Features

- Adds a sparkle button to every tweet's action bar
- Generates 3 reply suggestions (witty, thoughtful, friendly) with one click
- Clicking a suggestion opens the reply composer and inserts the text
- Customizable reply instructions (tone, style, language)
- Style matching — scan your own tweets so replies sound like you

## Install Locally

1. **Clone the repo**

   ```bash
   git clone git@github.com:yippee-ki-yay/replyguy.git
   cd replyguy
   ```

2. **Load in Chrome**

   - Navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in top right)
   - Click **Load unpacked**
   - Select the cloned `replyguy` folder

3. **Configure**

   - Click the ReplyGuy extension icon in the Chrome toolbar
   - Enter your [Anthropic API key](https://console.anthropic.com/settings/keys)
   - Optionally add custom instructions to control reply tone/style
   - Click **Save Settings**

4. **Scan your writing style** (optional)

   - Open [x.com](https://x.com) in a tab
   - Click the ReplyGuy extension icon
   - Enter your X handle (e.g. `@yourusername`)
   - Click **Scan** — the tab will briefly visit your profile, scroll through your recent tweets, and save up to 20 of them
   - Once done you'll see a confirmation (e.g. "Done! 18 tweets saved for style matching")
   - Generated replies will now match your voice and writing style

5. **Use**

   - Go to [x.com](https://x.com)
   - Click the sparkle button on any tweet
   - Pick a suggestion — it gets inserted into the reply composer

## Tech

- Manifest V3 Chrome extension
- Claude Haiku 4.5 for fast, low-cost generation
- No build step, no dependencies
