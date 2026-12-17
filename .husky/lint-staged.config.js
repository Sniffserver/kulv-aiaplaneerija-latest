export default {
  "*.{ts,tsx}": ["eslint --max-warnings=0", "prettier --check"],
  "*.{css,scss}": "prettier --check",
  "*.{json,md}": "prettier --check",
};
