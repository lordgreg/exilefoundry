# PoE 2 Build Planner publishing

How ExileFoundry turns a guide into the in-game Path of Exile 2 Build Planner,
who publishes it, and who subscribes.

## One file per guide

The guide page's **Build Planner** section downloads one
`exilefoundry-<guide-id>.build` file for the whole guide. Every authored step is
encoded with `level_interval`, so the client shows the passives, ascendancy
points, gems and gear for the player's current level. There are no per-step
files and no "load the next Act file" step.

The file is generated from the same `poe2StepSnapshot` view that the page uses,
so the guide and the in-game plan cannot disagree.

## Who does what

| Role | Action | Frequency |
|---|---|---|
| Guide owner | Uploads the guide's `.build` file to `pathofexile2.com`, records the build id, and re-uploads when the guide changes | Once per guide, then per update |
| Reader | Clicks **Subscribe in-game** on the guide and confirms on `pathofexile2.com` | Once per guide |
| Reader without an account or console | Downloads the `.build` file and copies it into the BuildPlanner folder | Per guide update |

**Only the guide owner publishes.** Readers do not publish anything; they
subscribe to the build the owner already uploaded. A reader can upload the
downloaded file to their own account if they prefer, but that copy is a
snapshot and will not receive later updates.

## Owner workflow

1. Open the guide page and select the **Build Planner** section.
2. Click **Download .build**. The file covers every step in the guide.
3. Open the **Guide author: publish or update on pathofexile2.com** disclosure
   and click **Download and open the official upload page**. Sign in with the
   account that should own the build.
4. Upload the file once. The site creates a build page at
   `https://pathofexile2.com/build/<buildId>`.
5. Copy `<buildId>` into the guide's seed as:

   ```json
   "pathofexile2BuildId": "<buildId>"
   ```

   The field is optional and schema-validated. It is the only change needed for
   the public **Subscribe in-game** button to appear.
6. Deploy the guide. Confirm the button opens the correct official build page.
7. When the guide changes, regenerate the file and re-upload it from the same
   build's edit page. Subscribers receive the update automatically; the build
   URL stays stable.

## Reader workflow

1. Click **Subscribe in-game** on the guide.
2. Sign in on `pathofexile2.com` if prompted and confirm the subscription.
3. Open Path of Exile 2, open the passive tree, and choose the build from the
   Build Planner selector.
4. The plan follows the character's level using the file's `level_interval`
   ranges. It does not modify the character.

The official subscription works on PC and consoles. Without a subscription,
download the file and place it in the local BuildPlanner folder:

- Windows: `Documents\My Games\Path of Exile 2\BuildPlanner`
- Steam Deck: the game's Proton prefix under
  `steamapps/compatdata/2315204395/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile 2/BuildPlanner`

The guide page can also write the file directly to a chosen folder in browsers
that support the File System Access API.

## Authentication and automation

There is **no public API for publishing builds**, and the official developer
API has no build-planner scope. Publishing is a signed-in website action. Do not
store or share a `POESESSID` or any other website session cookie in the
repository, CI, or the browser app.

GGG's developer documentation says requests for internal website APIs are
denied and that reverse-engineering endpoints outside the documentation is
against the Terms of Use. The Terms of Use also prohibit automated bots against
the website. The publishing step therefore stays manual and owner-operated.
If a publishing integration becomes available, it must be negotiated with GGG
rather than scraped from the site.

## Verification checklist

- [ ] The downloaded file's name is `exilefoundry-<guide-id>.build`.
- [ ] The file contains `passives`, `skills` and `inventory_slots` with
  `level_interval` ranges.
- [ ] The file contains the guide's class ascendancy id.
- [ ] The official build page opens from the guide's **Subscribe in-game**
  button.
- [ ] The in-game selector shows the guide with the expected level range.
- [ ] A passive that changes at a later step appears only from that level.
- [ ] Re-uploading an edited file updates an existing subscriber.
- [ ] The `.build` `link` field opens the guide (the domain must be accepted by
  the client).

## Troubleshooting

| Symptom | Check |
|---|---|
| No **Subscribe in-game** button | `pathofexile2BuildId` is missing or the build id is wrong. |
| Build page opens but subscription does nothing | Sign in on the official site and confirm the subscription. |
| In-game planner is missing | The account has no subscribed build, or the local BuildPlanner folder has no valid file. |
| Guidance stops at a level | The old per-step file is still in the folder; replace it with the one-file export. |
| Gear hint is missing | The slot has no official `Inventories` id; the export reports the skipped slot as a warning. |
| Passive or gem is missing | The pinned official table has no id; the export reports it as a warning rather than guessing. |
