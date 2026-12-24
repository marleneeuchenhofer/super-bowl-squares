# Setup

## 1. Google Sheet

Use a personal Gmail account. School and work accounts often block sharing a web app with "Anyone".

1. Create a blank Google Sheet. Keep it private.
2. Open **Extensions > Apps Script**. Replace everything in the editor with the contents of `apps-script/Code.gs` and save.
3. Choose **setup** in the function list and click **Run**. Google asks for permission and warns that the app is unverified, because it is your own script. Choose **Advanced**, then continue.
4. Back in the Sheet, reload the page. You should see the tabs Responses, Manual, Board, Game and Settings, and a **Squares** menu.
5. Fill in the **Settings** tab: site password, your email and the payment instructions. For bank transfer, include name, IBAN and BIC.

## 2. Connect the website

1. In Apps Script, choose **Deploy > New deployment > Web app**.
2. Set **Execute as** to *Me* and **Who has access** to *Anyone*. Visitors still need the password.
3. Copy the web app URL ending in `/exec` into `docs/config.js`.

If you change `Code.gs` later, use **Deploy > Manage deployments > Edit > New version**, so the URL stays the same.

## 3. GitHub Pages

1. Create a public GitHub repository and push this folder to it.
2. In the repository, open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/docs`.
3. Open the address GitHub shows. Make a test claim, check the email, tick Paid, and see the board change. Then delete the test rows.
4. Share the language links: the address with `en/` or `de/` at the end, such as `…github.io/super-bowl-squares/de/` for German friends. The plain address picks a language from the visitor's last visit or browser.

# Running it

| To do this | Do this in the Sheet |
| --- | --- |
| Mark someone as paid | Tick **Paid** in Responses or Manual |
| Free up a square | Tick **Released** in Responses or Manual |
| Add someone who texted you | Fill a row in **Manual**. Several squares are fine: `AA, AB, BC` |
| Change the fundraiser total | Edit **Fundraiser raised** in Settings |

Never edit the **Board** tab; it is rebuilt automatically. The website follows within about a minute.

Red rows need attention; the **Check** column says why. Yellow rows in Responses have been unpaid for more than 5 days.

Google limits a free account to about 100 email recipients a day. Each claim uses two, one for the buyer and one for your copy. If an email fails, the claim is still saved and its Notes column says so.

## Before the game

Use the **Squares** menu in order:

1. **Freeze board.** Stops new claims and offers to release unpaid squares.
2. **Leftovers.** Double up (exactly 50 taken), cover the rest yourself, or leave them empty.
3. **Draw the numbers.** This happens once. Deal with unpaid squares first, because they can win.

Then replace the two team names in the **Game** tab.

## During the game

After Q1, halftime, Q3 and the end, type each team's **total** score in the **Game** tab. The website highlights the winning square.
