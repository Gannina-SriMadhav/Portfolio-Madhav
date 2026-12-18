/** How many received files have not been saved yet (read by the admin shell before it unmounts them). */
let count = 0;
export const setUnsaved = (n: number) => { count = n; };
export const confirmDiscard = () =>
  count === 0 || window.confirm(`${count} received file(s) are not downloaded yet and will be lost. Continue?`);
