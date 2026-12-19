// Random username generator
(function () {
  "use strict";

  const LETTERS = "abcdefghijklmnopqrstuvwxyz";
  const NUMBERS = "0123456789";

  // Build the pool of characters based on the selected options
  function buildCharset(useLetters, useNumbers) {
    return (useLetters ? LETTERS : "") + (useNumbers ? NUMBERS : "");
  }

  // Total number of different names for a given length and charset
  function capacity(length, charset) {
    return Math.pow(charset.length, length);
  }

  // Create one random name using the browser's secure random source
  function randomName(length, charset) {
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    let name = "";
    for (let i = 0; i < length; i++) {
      name += charset[values[i] % charset.length];
    }
    return name;
  }

  window.DUC_Generator = { buildCharset, capacity, randomName };
})();
