import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';

const API_BASE_URL = 'https://onrender.com';

export default function OwnerAdminLoginModal({ visible, onClose, onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = async () => {
    const cleanEmail = email.trim();
    const cleanPass = password.trim();
    const cleanPin = pin.trim();

    if (!cleanEmail || !cleanPass || cleanPin.length !== 6) {
      setErrorMsg('Enter Admin Email, Admin Password, and 6-Digit Secret PIN.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password: cleanPass,
          pin: cleanPin,
          device_info: `${Platform.OS} ${Platform.Version}`,
        }),
      });

      const data = await response.json();
      const adminToken = data.admin_token || data.token;

      if (!response.ok || !adminToken) {
        setErrorMsg(data.detail || 'Access Denied. Security Alert Sent.');
        setLoading(false);
        return;
      }

      setEmail('');
      setPassword('');
      setPin('');
      setLoading(false);
      onSuccess(adminToken);
    } catch (err) {
      setErrorMsg('Server connection error. Check Render live status.');
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeTxt}>✕</Text>
          </TouchableOpacity>

          <Text style={styles.title}>OWNER ADMIN SHIELD</Text>
          <Text style={styles.subtitle}>Yash Entertainments • 3-Field Verification</Text>

          <TextInput
            style={styles.input}
            placeholder="Admin Email"
            placeholderTextColor="#7A8599"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Admin Password"
            placeholderTextColor="#7A8599"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TextInput
            style={styles.input}
            placeholder="6-Digit Secret PIN"
            placeholderTextColor="#7A8599"
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            value={pin}
            onChangeText={setPin}
          />

          {errorMsg ? <Text style={styles.errorTxt}>{errorMsg}</Text> : null}

          <TouchableOpacity
            style={[styles.btn, loading && { opacity: 0.7 }]}
            onPress={handleVerify}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#000" />
            ) : (
              <Text style={styles.btnTxt}>VERIFY & OPEN ADMIN PANEL</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#111520',
    borderRadius: 18,
    padding: 22,
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 14,
    padding: 6,
    zIndex: 10,
  },
  closeTxt: { color: '#94A3B8', fontSize: 18, fontWeight: '800' },
  title: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 1,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#1A202E',
    color: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#2C3548',
    marginBottom: 12,
  },
  errorTxt: {
    color: '#FF4D4F',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 10,
    fontWeight: '700',
  },
  btn: {
    backgroundColor: '#FFD700',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  btnTxt: { color: '#000', fontWeight: '900', fontSize: 13, letterSpacing: 0.5 },
});
