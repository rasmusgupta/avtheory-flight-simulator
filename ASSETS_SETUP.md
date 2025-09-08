# Asset Setup Instructions

To complete the AvTheory branding, you need to copy the following image files to the specified locations:

## Required Files

1. **AvTheoryAi_logo.png** - The main AvTheory logo
2. **bg_bluedark.png** - The background texture

## Installation Steps

### Option 1: Static Assets (Recommended)
Copy the files to the static assets directory:
```
src/renderer/assets/
├── AvTheoryAi_logo.png
└── bg_bluedark.png
```

### Option 2: Public Assets
Alternatively, copy to the public directory:
```
public/assets/images/
├── AvTheoryAi_logo.png
└── bg_bluedark.png
```

## After Copying Files

1. The application will automatically detect the logo file and display it
2. If the logo file is not found, it will fall back to an SVG version with "AvTheory AI" text
3. The background will use the blue gradient overlay with the bg_bluedark.png texture when available

## File Requirements

- **AvTheoryAi_logo.png**: Should be a high-resolution PNG with transparent background
- **bg_bluedark.png**: Background texture image that will be overlaid with blue gradients

## Testing

After copying the files:
1. Run `npm run build` to rebuild with new assets
2. Run `npm start` to test the application
3. Verify the logo appears in the header and loading screen
4. Check that the background texture is visible behind the blue gradient overlay

The application is designed to work with or without these files, providing appropriate fallbacks.