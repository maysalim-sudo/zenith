# Privacy Policy for Zenith

**Last updated:** December 29, 2026

Zenith is made by Salim May ("we", "us"). This policy covers Zenith for Windows, Linux and Android, and the server behind it. It says what they store, where it goes, and how to have it deleted.

## 1. The short version

- Zenith works without an account. Your library then stays on your device.
- With an account, your library is stored on our server so all your devices can show it.
- Zenith has no ads and no analytics, and we don't sell your data.
- Videos and manga come from other companies' sites. They see your connection, as any website does.

## 2. Without an account

Your library, watch history, reading place, plans, searches and settings are stored on your device only. Removing the app removes them.

To show you titles, the app still asks our server for searches, title details, release dates and suggestions. For suggestions it sends the ids of titles from your library. We don't store these with your name or in a profile.

## 3. With an account

If you create an account, our server stores:

- **Your username and email address**, for signing in and for answering you.
- **Your password**, only as a bcrypt hash. We can't read it.
- **What you watch:** shows, films and episodes, their status, your ratings, when you watched them, and where you stopped in a video.
- **What you read:** the manga on your shelves, the chapters you have read, and where you stopped.
- **Trakt, if you connect it:** your Trakt username and the keys that let Zenith sync with it.

When you sign in, the titles already on that device can be added to your account. Plans in the calendar, searches and most settings stay on the device.

## 4. Technical logs

When an app talks to our server, the server and its host, Google Cloud, handle your IP address, the time, the address that was asked for, and the type of app or browser. This is used to keep the service running, to find errors and to stop abuse, such as password guessing. These logs are kept for a limited time.

## 5. Other services

Zenith connects your device to these services. Each one sees your IP address and handles it under its own policy.

- **The Movie Database (TMDB):** posters and pictures load directly from TMDB. Titles and descriptions reach you through our server. We don't send TMDB your name, email address or watch history. [TMDB's policy](https://www.themoviedb.org/privacy-policy)
- **Video servers:** when you play something, the video comes from a server run by someone else. It sees which title you play, and may use cookies or trackers. Zenith blocks many of them, but can't promise to block all. We don't run these servers.
- **YouTube:** when you play a trailer. [Google's policy](https://policies.google.com/privacy)
- **Manga sites:** when you search or read manga, the app asks the sites you have switched on, directly.
- **Trakt:** only if you connect it. What you watch is then synced both ways. You can disconnect it in Settings. [Trakt's policy](https://trakt.tv/privacy)
- **GitHub:** Zenith asks GitHub whether there is a newer version, shortly after it starts and every few hours, and downloads updates from there. Nothing about you or your library is sent. [GitHub's policy](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement)

## 6. No ads

Zenith was made for watching without ads. It shows none, works with no ad company, and doesn't use your data for advertising.

The video servers belong to others, and their pages may try to show ads of their own. Zenith blocks the ones it can.

## 7. Storage and security

Traffic between the apps and our server is encrypted (HTTPS). Account data is stored in MongoDB Atlas. No system is perfectly safe, so please use a password you don't use anywhere else.

## 8. Your choices, and deleting your account

Account data is kept until you ask us to delete it. To delete your account, or to get a copy of your data or have it corrected, write to [contact@salimos.cc](mailto:contact@salimos.cc) from the email address of your account. Deleting removes the account, library, watch history and reading data from our database for good.

What is stored only on your device goes when you remove the app or its data.

## 9. Children

Zenith is not meant for children under 13, and we don't knowingly collect their data. If you think a child has made an account, please write to us and we will delete it.

## 10. Changes

If this policy changes, the new version appears on this page with a new date.

## 11. Contact

Questions about this policy or your data: [contact@salimos.cc](mailto:contact@salimos.cc)

Project: [github.com/maysalim-sudo/zenith](https://github.com/maysalim-sudo/zenith)
