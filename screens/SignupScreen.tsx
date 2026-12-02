import React, { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert, Image, StyleSheet, ImageStyle, ViewStyle } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Feather } from '@expo/vector-icons'
import { signup } from "../services/authService"; // Ensure this import points to your signup service
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from 'moti';
import * as ImagePicker from 'expo-image-picker';
import { analytics } from "../utils/mixpanel";
import SocialLoginButtons from "../components/SocialLoginButtons";
import { setAuthFromSocial } from "../redux/slices/authSlice";
import { useTranslation } from "../hooks/useTranslation";
import { useBiometricEnrollmentPrompt } from "../hooks/useBiometricEnrollmentPrompt";
import type { SocialAuthResult } from "../services/socialAuth";
import { normalizeAuthResponse } from "../services/authTypes";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/navigation";
import { fetchBusinessCategories, type BusinessCategory } from "../services/platformApi";
import { useAppDispatch } from "../redux/store";

interface SignupData {
  username: string;
  email: string;
  password: string;
  name?: string;
  phone?: string;
  address?: string;
  logo?: {
    uri: string;
    type: string;
    name: string;
  };
  store_license?: {
    uri: string;
    type: string;
    name: string;
  };
  business_category?: string;
}

type SignupNavigation = NativeStackNavigationProp<RootStackParamList>;

const SignupScreen: React.FC = () => {
  const navigation = useNavigation<SignupNavigation>();
  const dispatch = useAppDispatch();
  const { t, languageCode } = useTranslation();
  const { maybeOfferBiometricEnrollment } = useBiometricEnrollmentPrompt();

  const [signupData, setSignupData] = useState<SignupData>({
    username: '',
    email: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<'client' | 'store'>('client');
  const [businessCategories, setBusinessCategories] = useState<BusinessCategory[]>([]);

  useEffect(() => {
    analytics.trackScreenView('Signup Screen');
  }, []);

  useEffect(() => {
    if (role !== 'store') return;
    let cancelled = false;
    fetchBusinessCategories(languageCode, 'mobile')
      .then((categories) => {
        if (cancelled) return;
        setBusinessCategories(categories);
        setSignupData((prev) => ({
          ...prev,
          business_category: prev.business_category || categories[0]?.slug || 'business',
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setBusinessCategories([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [languageCode, role]);

  const handleInputChange = (name: string, value: string) => {
    setSignupData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = async (name: 'logo' | 'store_license') => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled && result.assets.length > 0) {
      const file = {
        uri: result.assets[0].uri,
        type: result.assets[0].type || 'image/jpeg',
        name: result.assets[0].fileName || 'image.jpg',
      };
      setSignupData(prev => ({ ...prev, [name]: file }));
    }
  };

  const handleSocialSuccess = (result: SocialAuthResult) => {
    dispatch(setAuthFromSocial(result));
    analytics.trackSignup(result.username, {
      user_type: 'client',
      platform: 'mobile',
      method: 'social',
    });
    void maybeOfferBiometricEnrollment(result);
    Alert.alert(t('success'), result.message || t('loginSuccess'));
    if (result.needs_profile) {
      navigation.navigate('CompleteProfile');
      return;
    }
    navigation.navigate('MainTabs');
  };

  const handleSubmit = async () => {
    if (loading) return;
    
    setLoading(true);
    try {
      const { status, data } = await signup(role, signupData);
      console.log("Received", data);

      if (status === 200 || status === 201) {
        const authPayload = normalizeAuthResponse(data);
        dispatch(setAuthFromSocial(authPayload));
        analytics.trackSignup(signupData.username, {
          name: signupData.name,
          email: signupData.email,
          user_type: role,
          platform: 'mobile'
        });
        void maybeOfferBiometricEnrollment(authPayload);
        Alert.alert(t('success'), t('loginSuccess'));
        const needsVerify = Boolean(
          (data as { needs_email_verification?: boolean })?.needs_email_verification ?? true,
        );
        if (needsVerify && signupData.email) {
          navigation.navigate('OtpVerification', { email: signupData.email });
          return;
        }
        if (role === 'store') {
          navigation.navigate('BusinessDashboard');
        } else {
          navigation.navigate('MainTabs');
        }
      } else {
        Alert.alert("Falha no Cadastro", data.message || "Por favor, tente novamente.");
      }
    } catch (error) {
      console.error("Signup error:", error);
      analytics.trackError('Signup Failed', { role, error: String(error) });
      Alert.alert("Erro de Rede", "Não foi possível conectar. Por favor, tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(prevState => !prevState);
  };

  const getRoleButtonStyle = (selected: boolean): ViewStyle => ({
    flex: 1,
    padding: 15,
    marginHorizontal: 5,
    borderWidth: 1,
    borderColor: selected ? '#0077cc' : '#ccc',
    backgroundColor: selected ? '#0077cc' : '#fff',
    borderRadius: 5,
    alignItems: 'center',
  });

  return (
    <LinearGradient colors={['#FCB61A', '#0171CE']} style={styles.container}>
      <MotiView
        from={{ opacity: 0, translateY: -100 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: 'timing', duration: 500 }}
        style={styles.formContainer}
      >
        <View style={styles.imageContainer}>
          <Image source={require("../assets/azul.png")} style={styles.logo} />
        </View>
        <Text style={styles.title}>Crie sua conta</Text>
        <TouchableOpacity onPress={() => navigation.navigate("UserLogin")}>
          <Text style={styles.signupLink}>
            Já tem uma conta?{" "}
            <Text style={styles.signupText}>Faça login aqui</Text>
          </Text>
        </TouchableOpacity>
        <View style={styles.inputContainer}>
          <View style={styles.roleSelection}>
            <TouchableOpacity style={getRoleButtonStyle(role === 'client')} onPress={() => setRole('client')}>
              <Text style={styles.roleButtonText}>{t('client', 'Client')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={getRoleButtonStyle(role === 'store')} onPress={() => setRole('store')}>
              <Text style={styles.roleButtonText}>{t('store', 'Store')}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.inputContainer}>
          <TextInput
            placeholder="Nome de usuário"
            value={signupData.username}
            onChangeText={text => handleInputChange('username', text)}
            style={styles.input}
          />
        </View>
        <View style={styles.inputContainer}>
          <TextInput
            placeholder="Email"
            value={signupData.email}
            onChangeText={text => handleInputChange('email', text)}
            style={styles.input}
          />
        </View>
        <View style={styles.inputContainer}>
          <TextInput
            placeholder="Senha"
            value={signupData.password}
            onChangeText={text => handleInputChange('password', text)}
            secureTextEntry={!showPassword}
            style={styles.input}
          />
          <TouchableOpacity onPress={togglePasswordVisibility} style={styles.eyeIcon}>
            {showPassword ? <Feather name="eye-off" size={20} color="#040405"/> : <Feather name="eye" size={20} color="#040405" />}
          </TouchableOpacity>
        </View>
        {role === 'store' && (
          <>
            <View style={styles.roleSelection}>
              {businessCategories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={getRoleButtonStyle(signupData.business_category === category.slug)}
                  onPress={() => setSignupData((prev) => ({ ...prev, business_category: category.slug }))}
                >
                  <Text style={styles.roleButtonText}>{category.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.fileButton}
              onPress={() => handleFileChange('logo')}
            >
              <Text style={styles.fileButtonText}>Selecionar Logo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.fileButton}
              onPress={() => handleFileChange('store_license')}
            >
              <Text style={styles.fileButtonText}>Selecionar Licença do storee</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity onPress={handleSubmit} style={styles.signupButton} disabled={loading}>
          <Text style={styles.signupButtonText}>{t('signUp', 'Sign up')}</Text>
        </TouchableOpacity>
        <SocialLoginButtons onSuccess={handleSocialSuccess} disabled={loading} />
      </MotiView>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      )}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  formContainer: {
    width: '100%',
    maxWidth: 400,
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 10,
    shadowOpacity: 0.25,
    shadowRadius: 5,
    shadowColor: '#000',
    shadowOffset: { height: 0, width: 0 }
  },
  imageContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20
  },
  logo: {
    width: 100,
    height: 100
  } as ImageStyle,
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20
  },
  signupLink: {
    fontSize: 16,
    textAlign: 'center',
    color: '#555',
    marginBottom: 20
  },
  signupText: {
    color: '#0077cc',
    textDecorationLine: 'underline'
  },
  inputContainer: {
    marginBottom: 10
  },
  input: {
    fontSize: 16,
    padding: 12,
    backgroundColor: '#f0f0f0',
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 8,
    width: '100%'
  },
  eyeIcon: {
    position: 'absolute',
    right: 10,
    top: 12,
    padding: 10
  },
  roleSelection: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  roleButtonText: {
    color: '#000',
  },
  fileButton: {
    width: '100%',
    padding: 15,
    marginVertical: 5,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 5,
    alignItems: 'center',
    backgroundColor: '#f0f0f0'
  },
  fileButtonText: {
    color: '#0077cc',
  },
  signupButton: {
    backgroundColor: '#0077cc',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
  },
  signupButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold'
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center'
  }
});

export default SignupScreen;
