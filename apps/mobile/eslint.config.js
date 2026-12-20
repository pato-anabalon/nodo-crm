const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expo,
  { ignores: ["dist/*", ".expo/*"] },
  {
    // React Native's own Text draws in the system face, and nothing on screen
    // says so until somebody compares two screens: every file takes them from
    // `components/text`, which draws in Public Sans.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/text.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react-native",
              importNames: ["Text", "TextInput"],
              message: "Use Text and TextInput from @/components/text, which draw in Public Sans.",
            },
          ],
        },
      ],
    },
  },
]);
