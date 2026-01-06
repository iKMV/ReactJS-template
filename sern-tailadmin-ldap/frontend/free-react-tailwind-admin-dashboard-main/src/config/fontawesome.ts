import { library, config } from '@fortawesome/fontawesome-svg-core';
import { fas } from '@fortawesome/free-solid-svg-icons';

// Tell Font Awesome to skip adding the CSS automatically since it's being imported in index.css
config.autoAddCss = false;

// Add all solid and light icons to the library
library.add(fas);
