const fs = require('fs');
const path = require('path');

// Read package.json
const packageJsonPath = path.join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

// Get current version
const currentVersion = packageJson.version;
console.log(`Current version: ${currentVersion}`);

// Increment patch version
const versionParts = currentVersion.split('.').map(Number);
versionParts[2] += 1;
const newVersion = versionParts.join('.');
console.log(`New version: ${newVersion}`);

// Update package.json
packageJson.version = newVersion;
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
console.log('Updated package.json');

// Update claude.md
const claudeMdPath = path.join(__dirname, '..', 'claude.md');
const timestamp = new Date().toISOString();
const claudeMdContent = `# HttpShot Version History

## Latest Version
- **Version**: ${newVersion}
- **Build Date**: ${timestamp}
- **Type**: Patch Release

## Version History
| Version | Date | Notes |
|---------|------|-------|
| ${newVersion} | ${timestamp} | Automated patch version bump |
| ${currentVersion} | Previous | Previous version |

## Build Commands
- \`npm run build\` - Compile and build the extension
- \`npm run package\` - Package the extension with version bump
`;

fs.writeFileSync(claudeMdPath, claudeMdContent);
console.log('Updated claude.md');

console.log(`\nVersion bumped from ${currentVersion} to ${newVersion}`);
