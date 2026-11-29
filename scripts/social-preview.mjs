import { chromium } from 'playwright-core';
const browser=await chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true});
const page=await browser.newPage({viewport:{width:1200,height:630}});
await page.setContent(`<html><body style="margin:0;background:#f8f7f2;font-family:Arial;color:#14221c;padding:80px;box-sizing:border-box;height:630px;border-bottom:20px solid #135c45"><div style="font-size:32px;font-weight:bold;color:#135c45">VoiceYatra</div><h1 style="font-size:68px;max-width:850px;line-height:1.1;margin:44px 0 24px">Your journey,<br>in your words.</h1><p style="font-size:28px">Voice-first travel in English, Hindi, Bengali and Tamil.</p><p style="font-size:22px;color:#384940;margin-top:44px">Demo · Simulated travel and payments</p></body></html>`);
await page.screenshot({path:'client/public/social-preview.png'});await browser.close();
