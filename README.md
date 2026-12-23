# Safe to Spend

Your monthly budget, turned into one number: how much you can safely spend **today**.

**Live:** https://safe-to-spend-log.pages.dev · also on GitHub Pages: https://altairmakes.github.io/safe-to-spend/

![Safe to Spend](assets/screenshot.png)

Tell it your take-home pay, fixed bills and savings goal once. Log what you buy in a few seconds. Before you log a purchase, it shows what that purchase does to today and to the rest of the month.

## Features
- One daily number, with the calculation shown step by step
- Live preview: "after this you'll have $25.33 left for today"
- Month calendar colored under / over the daily plan
- Category totals with optional limits
- Piggy bank showing how much you're keeping vs. the plan
- Backup, restore and CSV export; hold-to-erase
- No account, no bank login, no tracking: data stays in your browser

## The math (whole cents)
- Spendable = pay − bills − savings
- Today's share = floor((spendable − spent before today) ÷ days left including today)
- Left for today = today's share − spent today

## Built with
Plain HTML, CSS and JavaScript · [GSAP](https://gsap.com) (ScrollTrigger, SplitText) · [Lenis](https://github.com/darkroomengineering/lenis) smooth scroll · [three.js](https://threejs.org) 3D piggy bank · motion ideas from [React Bits](https://github.com/DavidHDev/react-bits), rewritten in vanilla JS. Licenses in `licenses/`.

Not financial advice.
