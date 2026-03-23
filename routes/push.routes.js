// server/routes/push.routes.js
import express from 'express';
import authMiddleware from '../middleware/auth.js';
import User from '../models/User.js';
import { sendPushNotification } from '../services/pushService.js';

const router = express.Router();

// Handle push subscription
// In server/routes/push.routes.js - REPLACE the subscribe route
// REPLACE the subscribe route with this fixed version
router.post('/subscribe', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { subscription } = req.body;

    if (!subscription) {
      return res.json({
        success: true,
        publicKey: process.env.VAPID_PUBLIC_KEY
      });
    }

    console.log('📝 Saving push subscription for user:', userId);

    // Convert subscription to string for storage
    const subscriptionString = JSON.stringify(subscription);

    // Find the user first to check current subscriptions
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Initialize pushSubscriptions array if it doesn't exist
    if (!user.pushSubscriptions) {
      user.pushSubscriptions = [];
    }

    // Check if subscription already exists
    const subscriptionExists = user.pushSubscriptions.some(
      sub => sub === subscriptionString
    );

    if (!subscriptionExists) {
      user.pushSubscriptions.push(subscriptionString);
      await user.save();
      console.log('✅ New subscription added');
    } else {
      console.log('ℹ️ Subscription already exists');
    }

    console.log('✅ Total subscriptions:', user.pushSubscriptions.length);

    res.json({ 
      success: true, 
      message: 'Push subscription saved successfully',
      subscriptionCount: user.pushSubscriptions.length
    });

  } catch (err) {
    console.error('❌ Push subscription error:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to save push subscription: ' + err.message 
    });
  }
});
// Get notification preferences
router.get('/preferences', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('notificationPreferences');
    res.json({ success: true, preferences: user.notificationPreferences });
  } catch (error) {
    console.error('❌ Get preferences error:', error);
    res.status(500).json({ success: false, message: 'Error fetching preferences' });
  }
});

// Update notification preferences
router.put('/preferences', authMiddleware, async (req, res) => {
  try {
    const { preferences } = req.body;
    await User.findByIdAndUpdate(req.user.id, { notificationPreferences: preferences });
    res.json({ success: true, message: 'Preferences updated' });
  } catch (error) {
    console.error('❌ Update preferences error:', error);
    res.status(500).json({ success: false, message: 'Error updating preferences' });
  }
});

// Test push notification route
router.post('/test', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log('📋 Testing push notification for user:', userId);

    // Send test push notification
    const result = await sendPushNotification(userId, {
      title: 'Test Notification ✅',
      message: 'This is a test push notification from EmergyLink! If you see this, push notifications are working! 🎉',
      url: `${process.env.CLIENT_URL || 'http://localhost:5173'}/medications`
    });

    if (result) {
      res.json({ 
        success: true, 
        message: 'Test push notification sent successfully' 
      });
    } else {
      res.status(400).json({ 
        success: false, 
        message: 'No push subscriptions found for this user' 
      });
    }

  } catch (error) {
    console.error('❌ Test push error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to send test notification: ' + error.message 
    });
  }
});

// Delete push subscription
router.delete('/subscribe', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { subscription } = req.body;

    await User.findByIdAndUpdate(
      userId,
      {
        $pull: { pushSubscriptions: JSON.stringify(subscription) }
      }
    );

    res.json({ 
      success: true, 
      message: 'Push subscription removed successfully' 
    });
  } catch (error) {
    console.error('❌ Delete subscription error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to remove push subscription' 
    });
  }
});

// Get push subscription status
router.get('/status', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('pushSubscriptions notificationPreferences');
    
    const status = {
      hasSubscriptions: user.pushSubscriptions && user.pushSubscriptions.length > 0,
      pushEnabled: user.notificationPreferences?.push !== false,
      emailEnabled: user.notificationPreferences?.email !== false
    };

    res.json({ success: true, status });
  } catch (error) {
    console.error('❌ Get status error:', error);
    res.status(500).json({ success: false, message: 'Error fetching push status' });
  }
});

export default router;