// import { JSDOM } from 'jsdom';
// import createDOMPurify from 'dompurify';

// // Create DOMPurify instance
// const window = new JSDOM('').window;
// const DOMPurify = createDOMPurify(window);

// /**
//  * Sanitizes user input to prevent XSS attacks
//  * @param {string} input - The user input to sanitize
//  * @returns {string} - Sanitized string
//  */
// export const sanitizeInput = (input) => {
//   if (typeof input !== 'string') {
//     return input;
//   }
  
//   // Configure DOMPurify to strip all HTML
//   return DOMPurify.sanitize(input, { ALLOWED_TAGS: [] });
// };




// If the input is empty or null, it just returns it back (nothing to do)
// It runs the string through DOMPurify, which removes any HTML tags and dangerous attributes
import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";

const window = new JSDOM("").window;
const DOMPurify = createDOMPurify(window);

export function sanitizeInput(input) {
  if (input == null) return input;
  const str = String(input);

  // First, run DOMPurify to remove dangerous tags/attributes.
  // Allow no tags by default — this strips tags but may remove script contents.
  const sanitized = DOMPurify.sanitize(str, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });

  // If sanitized is empty string (DOMPurify removed element + content),
  // fall back to extracting textContent using JSDOM so inner text is preserved.
  if (sanitized === "" && /<[^>]+>/.test(str)) {
    try {
      const tmp = new JSDOM("").window.document.createElement("div");
      tmp.innerHTML = str;
      // textContent preserves the inner text but removes tags
      const text = tmp.textContent || tmp.innerText || "";
      return text.trim();
    } catch (e) {
      return "";
    }
  }

  // Otherwise return sanitized (already tag-free or with safe tags)
  return sanitized;
}
