/* Rigenera css/tailwind.css:
 *   npx --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i css/tailwind.input.css -o css/tailwind.css --minify
 */
module.exports = {
  content: ['./index.html', './js/**/*.js'],
  theme: { extend: {} },
  plugins: []
};
