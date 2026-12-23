// What to clean up when the user leaves a screen: clicks, listeners, drones, timers.
// The router calls leave() before it draws the next screen.
let current = 0;
const fns = new Set();

/** Run fn when the user leaves this screen. Returns a function that forgets it. */
export function onLeave(fn) {
  fns.add(fn);
  return () => fns.delete(fn);
}
export function leave() {
  current++;
  const list = [...fns];
  fns.clear();
  list.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  });
}
/** Pass a promise's result on only while the user is still on the same screen. */
export function whileHere(promise) {
  const here = current;
  return new Promise((resolve, reject) =>
    promise.then(
      (v) => here === current && resolve(v),
      (e) => here === current && reject(e)
    )
  );
}
