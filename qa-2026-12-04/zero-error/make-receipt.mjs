import { chromium } from "playwright-core";
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 420, height: 640 } });
await page.setContent(`<div style="font-family:monospace;background:#fff;color:#000;padding:28px;width:360px;font-size:17px;line-height:1.55">
<div style="text-align:center;font-size:22px;font-weight:bold">WALMART SUPERCENTER</div>
<div style="text-align:center">1234 Main Street<br>Springfield, IL 62701</div>
<div style="margin-top:14px">Date: 12/01/2026&nbsp;&nbsp;14:32</div>
<hr>
<div>MILK 1GAL&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;3.98</div>
<div>BREAD&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;2.50</div>
<div>EGGS 12CT&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;4.29</div>
<hr>
<div>SUBTOTAL&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;10.77</div>
<div>TAX&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;0.86</div>
<div style="font-weight:bold;font-size:20px">TOTAL&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;11.63</div>
<hr>
<div style="text-align:center">THANK YOU</div>
</div>`);
await page.screenshot({ path: "qa-2026-12-04/zero-error/test-receipt.png" });
await browser.close();
console.log("receipt image written");
