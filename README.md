# Edina's Snack Shop

A website that compares vending machine snacks and drinks at Costco, Sam's Club and BJ's by price per unit.

**Open the shop:** https://danielstoller.github.io/vending-shop/

## Put it on someone else's laptop

Pick the one that fits.

| They want to | Do this | GitHub key? |
| --- | --- | --- |
| Browse, compare and build a shopping list | [A. Open the link](#a-open-the-link) | No |
| Also fill their club carts with one button | [B. Add the price helper](#b-add-the-price-helper) | No |
| Update this shop's prices and snacks for everyone | [C. Let a laptop update the shop](#c-let-a-laptop-update-the-shop) | Yes |
| Run a separate shop of their own | [D. Make their own copy](#d-make-their-own-copy) | Their own |

### A. Open the link

1. On their laptop, open https://danielstoller.github.io/vending-shop/ in any browser.
2. Bookmark it.

There is nothing to install and no account to make. Their cart, votes and targets are saved in that browser only, so they start fresh and don't see yours.

### B. Add the price helper

The price helper is a small, free Chrome extension. It adds an **Add these to my club carts** button to the shop's cart. It needs Google Chrome on a computer, but no account or key.

1. **[Download the files](https://github.com/danielstoller/vending-shop/archive/refs/heads/main.zip)** and unzip them. Move the `price-helper` folder inside somewhere it can stay, such as Documents. Chrome stops running the helper if that folder is moved or deleted. The rest of the download can be deleted.
2. In Chrome, go to `chrome://extensions` and turn on **Developer mode** at the top right.
3. Click **Load unpacked** and choose the `price-helper` folder. The shop opens, ready to use. If the shop was already open in another tab, reload that tab.
4. Sign in to Costco, Sam's Club and BJ's in the same Chrome, so items go into the right carts.

To use it, add items in the shop, open **Cart**, and press **Add these to my club carts**. The shop lists everything first, and nothing is added until you confirm. The clubs then open in background tabs, which close by themselves. It never places an order: you check out yourself on each club's site.

**To get a newer helper later:** download again, replace the files in the `price-helper` folder, and press the helper's reload arrow in `chrome://extensions`. Any settings are kept.

### C. Let a laptop update the shop

This lets a laptop save new prices and snacks for everyone, so only do it on one you trust. The shop's owner needs to be there to sign in to GitHub.

1. Do [B](#b-add-the-price-helper) first.
2. Right-click the helper's icon in Chrome and choose **Options**. The icon may be behind the puzzle piece at the top right.
3. Under **GitHub repository**, type `danielstoller/vending-shop`. The website address fills itself in.
4. **[Make the key on GitHub](https://github.com/settings/personal-access-tokens/new?name=Vending+shop+prices&expires_in=none&contents=write)**. The owner signs in, and the name, expiration and permission are already filled in. Then the owner:
   - chooses **Only select repositories** and picks `vending-shop`
   - checks that **Contents** says **Read and write**
   - generates the key and copies it right away, because GitHub shows it only once
5. Paste the key into the settings page, click **Connect**, and allow Chrome's question about the website.
6. Reload the shop and press **Refresh prices** to test it. This takes several minutes.
7. The owner signs out of GitHub on that laptop.

After that, it updates once a week while Chrome is open.

**To stop:** right-click the helper's icon, choose **Options**, press **Disconnect**, and delete that laptop's key on GitHub. The cart button keeps working.

### D. Make their own copy

They get their own web address, and nothing they change affects this shop.

1. They make a free account at https://github.com/signup and sign in.
2. They open https://github.com/danielstoller/vending-shop, click **Fork**, then **Create fork**.
3. In their copy, they open **Settings**, then **Pages**. Under **Branch** they choose `main` and `/ (root)`, and click **Save**.
4. After a few minutes their shop is at `https://THEIR-USERNAME.github.io/vending-shop/`.
5. To change the name, they open `index.html` in their copy, click the pencil, replace both places that say `Edina's Snack Shop`, and click **Commit changes**.
6. To keep prices up to date, they follow [C](#c-let-a-laptop-update-the-shop) with their own GitHub account, typing `THEIR-USERNAME/vending-shop` in step 3.
7. For other people to fill carts from the copy, they follow [B](#b-add-the-price-helper), then open the helper's **Options**, enter only the copy's website address, and click **Connect**.

## Keep keys private

A GitHub key works like a password. Make a separate one for each laptop, never send one to anybody, and never put one in this repository, because everyone can see it.

## Credits

Built-in product photos are from [Open Food Facts](https://world.openfoodfacts.org) contributors (CC BY-SA 3.0), resized. Store photos belong to the clubs and brands.
