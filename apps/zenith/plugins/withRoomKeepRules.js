const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Keeps Room databases' empty constructors through R8.
 *
 * The ads SDK brings WorkManager 2.7 with Room 2.2.5, which creates its database by reflection
 * (`WorkDatabase_Impl.newInstance()`). Its own keep rule keeps the class but not the constructor;
 * the stricter R8 of Android Gradle Plugin 9 (React Native 0.88) then removes the constructor and
 * the app crashes at start with "Failed to create an instance of androidx.work.impl.WorkDatabase".
 */
const RULES = `
# Room creates databases by reflection: keep their empty constructors (see plugins/withRoomKeepRules.js).
-keep class * extends androidx.room.RoomDatabase { <init>(); }
`;

module.exports = function withRoomKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const file = path.join(config.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!current.includes('androidx.room.RoomDatabase')) fs.writeFileSync(file, current + RULES);
      return config;
    },
  ]);
};
