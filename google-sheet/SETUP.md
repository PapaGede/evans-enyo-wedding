# Connect the RSVP form to a Google Sheet

About 5 minutes, done once. Use the Google account that should own the guest list.

## 1. Make the sheet
1. Go to https://sheets.new to open a new Google Sheet.
2. Name it, for example **Evans & Enyo RSVPs**.

## 2. Add the receiver script
1. In the sheet, open **Extensions → Apps Script**.
2. Delete everything in the editor, then paste in the whole of `rsvp-receiver.gs` (in this folder).
3. Click the **Save** icon.

## 3. Deploy it as a web app
1. Click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Click **Deploy**. Google asks you to authorise: choose your account, then **Advanced → Go to (project name) (unsafe) → Allow**. This screen appears because the script is your own and not verified by Google. It only gets access to this one sheet.
5. Copy the **Web app URL**. It ends in `/exec`.

To check it works, open that URL in a browser. You should see `{"ok":true,"note":"RSVP receiver is running."}`.

## 4. Send the URL to Claude
Paste the `/exec` URL into the chat. Claude adds it to the website and republishes it.
(If you'd rather do it yourself: in `index.html`, put the URL between the quotes of `data-endpoint=""` on the `<form>` line.)

Replies appear in a tab called **RSVPs** with the columns Received, Full name, Attending, Phone, Note and Email.

## If you change the script later
Use **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. That keeps the same URL. Making a "New deployment" instead gives a new URL, which would then need to go into the website.
