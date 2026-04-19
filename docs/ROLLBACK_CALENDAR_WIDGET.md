# Calendar Widget Plugin Rollback Documentation

## Issue
The `calendar-widget` plugin version 2.1.0 is currently causing a fatal error in the CMS, leading to unexpected crashes and rendering failures. The error log shows:
`Uncaught TypeError: Cannot read properties of undefined (reading 'render') — plugin 'calendar-widget' v2.1.0 after update from v1.9.4`

## Resolution
To resolve this system error, a system administrator must perform a rollback of the `calendar-widget` plugin to its previous stable version, **v1.9.4**.

### Steps for the System Administrator:
1. Connect to the CMS production server.
2. Navigate to the plugins directory.
3. Replace the `calendar-widget` directory contents with the v1.9.4 release.
4. Restart any relevant services (e.g., Node.js process or PHP FPM depending on the host setup).
5. Verify that the plugin renders correctly without throwing the fatal error.

## Image Processing Note
Additionally, the system is missing `ImageMagick`, which is preventing thumbnail generation for media uploads. The administrator should install ImageMagick (`apt-get install imagemagick` or equivalent) on the server to restore full functionality.
