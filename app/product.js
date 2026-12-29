// The name of the software itself, as opposed to the name of the library running it.
// This is the only place the apps read it from. See "Changing the name" in CONTRIBUTING.md.
(function (root) {
  'use strict';
  const RC = (root.RC = root.RC || {});
  RC.product = Object.freeze({
    name: 'Open Reading Challenge',
    version: '1.0.0',
    source: 'https://github.com/cwrigh13/Georges-River-Reads',
    author: 'Court Laszlo Wright',
    authorLink: 'https://www.cwrigh13.com/',
  });
})(globalThis);
