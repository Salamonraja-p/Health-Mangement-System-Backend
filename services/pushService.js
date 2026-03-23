// server/services/pushService.js
import webpush from 'web-push';
import User from '../models/User.js';

// Configure web push with your VAPID keys
webpush.setVapidDetails(
  'mailto:support@emergylink.in',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);
// In server/services/pushService.js - Add debug logging
export const sendPushNotification = async (userId, payload) => {
  try {
    console.log('🔍 Looking for user:', userId);
    const user = await User.findById(userId).select('pushSubscriptions');
    
    if (!user) {
      console.log('❌ User not found');
      return false;
    }

    console.log('📋 User found. Subscriptions:', user.pushSubscriptions?.length || 0);
    
    if (user.pushSubscriptions && user.pushSubscriptions.length > 0) {
      console.log('📲 Sending push to', user.pushSubscriptions.length, 'subscription(s)');
      
      const promises = user.pushSubscriptions.map((subscriptionJson, index) => {
        try {
          console.log(`🔄 Processing subscription ${index + 1}`);
          const subscription = JSON.parse(subscriptionJson);
          
          return webpush.sendNotification(subscription, JSON.stringify(payload))
            .then(() => {
              console.log(`✅ Push ${index + 1} sent successfully`);
              return true;
            })
            .catch(error => {
              console.error(`❌ Push ${index + 1} failed:`, error.message);
              if (error.statusCode === 410) {
                console.log('🗑️ Removing invalid subscription');
                User.findByIdAndUpdate(userId, {
                  $pull: { pushSubscriptions: subscriptionJson }
                });
              }
              return false;
            });
        } catch (parseError) {
          console.error('❌ Error parsing subscription:', parseError);
          return false;
        }
      });

      const results = await Promise.all(promises);
      const successCount = results.filter(result => result === true).length;
      
      console.log(`📊 Final results: ${successCount}/${results.length} successful`);
      return successCount > 0;

    } else {
      console.log('❌ No push subscriptions found');
      return false;
    }
  } catch (error) {
    console.error('❌ Error in push service:', error);
    return false;
  }
};

export default sendPushNotification;