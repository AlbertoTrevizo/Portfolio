/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{astro,ts}'],
	theme: {
		extend: {
			// The site's palette: change these two and everything follows, WebGL included.
			colors: {
				accent: '#FF4103',
				page: '#1A1A1A',
			},
			fontFamily: {
				mono: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
			},
		},
	},
}
