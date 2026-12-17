// Keeps the page on this machine: the pages load nothing from outside, so any request to another host is refused (and would show up as a failed check).
export async function isolate(page) {
  await page.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), route => route.abort());
}

// The page component is not exposed, so reach its logic object through React's fiber on a rendered node and run `fn(logic, arg)` there.
export const logic = (page, fn, arg) => page.evaluate(([src, a]) => {
  const el = [...document.querySelectorAll('*')].find(e => Object.keys(e).some(k => k.startsWith('__reactFiber$')));
  let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber$'))];
  while (f && !(f.stateNode && f.stateNode.logic)) f = f.return;
  return (0, eval)('(' + src + ')')(f.stateNode.logic, a);
}, [fn.toString(), arg]);

export const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
// Before the page has rendered, its raw template (with {{ }} placeholders) is in the document too, so skip that.
export const heading = page => page.locator('[data-step-heading]').filter({ hasNotText: '{{' });
// Welcome, Get started, skip the interests (or pick some), accept the rules, and stand on the hand-off step.
export async function toConnect(page, topics = [], url = '/Onboarding.dc.html') {
  await page.goto(url);
  await button(page, 'Get started').click();
  for (const t of topics) await page.getByRole('button', { name: new RegExp('\\s' + t + '$') }).click();
  if (topics.length) {
    await button(page, 'Continue').click();
    await page.getByText('I do not give consent to auto-follow relevant hashtags').click();
    await button(page, 'Continue').last().click();
  } else await button(page, 'Set Up Later').click();
  await page.getByRole('button', { name: /I agree to these rules/ }).click();
  await button(page, 'Continue').click();
}
