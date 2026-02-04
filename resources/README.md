# Icon Resources

## Converting SVG to PNG

To convert `icon.svg` to `icon.png` (128x128), use one of these methods:

### Option 1: Online Tools
- https://cloudconvert.com/svg-to-png
- https://convertio.co/svg-png/

### Option 2: Command Line (ImageMagick)
```bash
magick -background none icon.svg -resize 128x128 icon.png
```

### Option 3: Node.js (sharp)
```bash
npm install sharp
node -e "const sharp=require('sharp');sharp('resources/icon.svg').resize(128,128).png().toFile('resources/icon.png')"
```

## Icon Design
- **Theme**: HTTP testing with lightning bolt (fast requests)
- **Colors**: VS Code blue (#007acc) with gold lightning
- **Format**: SVG (scalable) + PNG (marketplace requirement)
