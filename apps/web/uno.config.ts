import { defineConfig, presetWind3 } from "unocss";

export default defineConfig({
    presets: [
        presetWind3()
    ],
    theme: {
        colors: {
            orange: "#ed6a5a",
            bg: "#2c4a51",
            bgdark: "#365b63",
            green: "#b6c649",
            white: "#fff",
            blue: "#aed9e0",
            darkgray: "#363636"
        }
    },
    // UnoCSS blends gradients in oklch by default, which changes the green -> orange look
    postprocess: (util) => {
        util.entries.forEach((entry) => {
            if (entry[0] === "--un-gradient-shape") {
                entry[1] = String(entry[1]).replace(" in oklch", "");
            }
        });
    }
});
