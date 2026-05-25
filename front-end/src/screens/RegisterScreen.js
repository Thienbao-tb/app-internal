import React, { useState } from 'react';
import {
	View,
	Text,
	TextInput,
	TouchableOpacity,
	StyleSheet,
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	StatusBar,
	Image,
	ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { postApi } from '../utils/ApiUtils';
import { ApiUrl } from '../constant/ApiConfig';

const GENDER_OPTIONS = [
	{ label: 'Nam', value: 'male', icon: 'male-outline' },
	{ label: 'Nữ', value: 'female', icon: 'female-outline' },
];

export default function RegisterScreen({ navigation }) {
	const [formData, setFormData] = useState({
		firstName: '',
		lastName: '',
		phone: '',
		email: '',
		username: '',
		password: '',
		confirmPassword: '',
		gender: 'male',
	});
	const [focusedField, setFocusedField] = useState('');
	const [showGenderDropdown, setShowGenderDropdown] = useState(false);
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const selectedGender = GENDER_OPTIONS.find(option => option.value === formData.gender);

	const updateField = (field, value) => {
		setFormData(previousState => ({
			...previousState,
			[field]: value,
		}));
	};

	const handleSelectGender = value => {
		updateField('gender', value);
		setFocusedField('');
		setShowGenderDropdown(false);
	};

	const getFirstErrorMessage = errors => {
		if (!errors || typeof errors !== 'object') {
			return null;
		}

		for (const fieldErrors of Object.values(errors)) {
			if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
				return fieldErrors[0];
			}
		}

		return null;
	};

	const handleRegister = async () => {
		const payload = {
			first_name: formData.firstName.trim(),
			last_name: formData.lastName.trim(),
			phone: formData.phone.trim(),
			email: formData.email.trim().toLowerCase(),
			username: formData.username.trim(),
			password: formData.password,
			gender: formData.gender,
		};

		if (!payload.first_name || !payload.last_name || !payload.phone || !payload.email || !payload.username || !payload.password) {
			Toast.show({
				type: 'error',
				text1: 'Thiếu thông tin',
				text2: 'Vui lòng nhập đầy đủ thông tin đăng ký.',
				position: 'top',
			});
			return;
		}

		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
			Toast.show({
				type: 'error',
				text1: 'Email không hợp lệ',
				text2: 'Vui lòng nhập đúng định dạng email.',
				position: 'top',
			});
			return;
		}

		if (payload.password.length < 8) {
			Toast.show({
				type: 'error',
				text1: 'Mật khẩu chưa hợp lệ',
				text2: 'Mật khẩu phải có ít nhất 8 ký tự.',
				position: 'top',
			});
			return;
		}

		if (payload.password !== formData.confirmPassword) {
			Toast.show({
				type: 'error',
				text1: 'Mật khẩu không khớp',
				text2: 'Vui lòng nhập lại phần xác nhận mật khẩu.',
				position: 'top',
			});
			return;
		}

		setShowGenderDropdown(false);
		setSubmitting(true);

		try {
			const response = await postApi(ApiUrl.REGISTER, payload);
			const resData = typeof response === 'string' ? JSON.parse(response) : response;

			if (resData.status === 'success') {
				navigation.replace('Login', {
					registeredUsername: payload.username,
					registeredSuccess: true,
				});
				return;
			}

			Toast.show({
				type: 'error',
				text1: 'Đăng ký thất bại',
				text2:
					getFirstErrorMessage(resData.errors) ||
					resData.message ||
					'Không thể đăng ký tài khoản lúc này.',
				position: 'top',
				visibilityTime: 5000,
			});
		} catch (error) {
			console.log('🔥 REGISTER ERROR:', error);
			Toast.show({
				type: 'error',
				text1: 'Lỗi kết nối',
				text2: 'Không thể kết nối tới máy chủ, vui lòng thử lại!',
				position: 'top',
			});
		} finally {
			setSubmitting(false);
		}
	};

	const renderInput = ({
		field,
		label,
		placeholder,
		icon,
		value,
		keyboardType = 'default',
		autoCapitalize = 'none',
		secureTextEntry = false,
		showToggle = false,
		onToggle,
	}) => (
		<View style={styles.inputGroup}>
			<Text style={styles.label}>{label}</Text>
			<View
				style={[
					styles.inputWrapper,
					focusedField === field && styles.inputWrapperFocused,
				]}
			>
				<View style={styles.inputIconContainer}>
					<Icon
						name={icon}
						size={22}
						color={focusedField === field ? '#E53935' : '#999'}
					/>
				</View>
				<TextInput
					style={[styles.input, showToggle && styles.passwordInput]}
					placeholder={placeholder}
					placeholderTextColor="#999"
					value={value}
					onChangeText={text => updateField(field, text)}
					editable={!submitting}
					keyboardType={keyboardType}
					autoCapitalize={autoCapitalize}
					secureTextEntry={secureTextEntry}
					onFocus={() => {
						setFocusedField(field);
						setShowGenderDropdown(false);
					}}
					onBlur={() => setFocusedField('')}
				/>
				{showToggle ? (
					<TouchableOpacity onPress={onToggle} style={styles.eyeIcon}>
						<Icon
							name={secureTextEntry ? 'eye-off-outline' : 'eye-outline'}
							size={24}
							color="#999"
						/>
					</TouchableOpacity>
				) : null}
			</View>
		</View>
	);

	return (
		<>
			<StatusBar barStyle="light-content" backgroundColor="#C62828" />
			<KeyboardAvoidingView
				behavior={Platform.OS === 'ios' ? 'padding' : undefined}
				style={styles.container}
			>
				<ScrollView
					contentContainerStyle={styles.scrollContent}
					showsVerticalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
					onScrollBeginDrag={() => setShowGenderDropdown(false)}
				>
					<View style={styles.header}>
						<TouchableOpacity
							style={styles.backButton}
							onPress={() => navigation.goBack()}
							activeOpacity={0.85}
						>
							<Icon name="arrow-back" size={20} color="#fff" />
						</TouchableOpacity>

						<View style={styles.logoCard}>
							<Image
								source={require('../../assets/logo-kimdo.jpeg')}
								style={styles.logoImage}
								resizeMode="contain"
							/>
						</View>
						<View style={styles.decorCircle1} />
						<View style={styles.decorCircle2} />
					</View>

					<View style={styles.formCard}>
						

						{renderInput({
							field: 'firstName',
							label: 'Họ',
							placeholder: 'Nhập họ',
							icon: 'person-outline',
							value: formData.firstName,
							autoCapitalize: 'words',
						})}

						{renderInput({
							field: 'lastName',
							label: 'Tên',
							placeholder: 'Nhập tên',
							icon: 'person-circle-outline',
							value: formData.lastName,
							autoCapitalize: 'words',
						})}

						{renderInput({
							field: 'phone',
							label: 'Số điện thoại',
							placeholder: 'Nhập số điện thoại',
							icon: 'call-outline',
							value: formData.phone,
							keyboardType: 'phone-pad',
						})}

						{renderInput({
							field: 'email',
							label: 'Email',
							placeholder: 'Nhập email',
							icon: 'mail-outline',
							value: formData.email,
							keyboardType: 'email-address',
						})}

						{renderInput({
							field: 'username',
							label: 'Tên đăng nhập',
							placeholder: 'Tạo tên đăng nhập',
							icon: 'at-outline',
							value: formData.username,
						})}

						{renderInput({
							field: 'password',
							label: 'Mật khẩu',
							placeholder: 'Nhập mật khẩu',
							icon: 'lock-closed-outline',
							value: formData.password,
							secureTextEntry: !showPassword,
							showToggle: true,
							onToggle: () => setShowPassword(previousState => !previousState),
						})}

						{renderInput({
							field: 'confirmPassword',
							label: 'Xác nhận mật khẩu',
							placeholder: 'Nhập lại mật khẩu',
							icon: 'shield-checkmark-outline',
							value: formData.confirmPassword,
							secureTextEntry: !showConfirmPassword,
							showToggle: true,
							onToggle: () => setShowConfirmPassword(previousState => !previousState),
						})}

						<View style={styles.inputGroup}>
							<Text style={styles.label}>Giới tính</Text>
							<TouchableOpacity
								style={[
									styles.selectWrapper,
									focusedField === 'gender' && styles.inputWrapperFocused,
								]}
								disabled={submitting}
								onPress={() => {
									setFocusedField('gender');
									setShowGenderDropdown(previousState => !previousState);
								}}
								activeOpacity={0.85}
							>
								<View style={styles.inputIconContainer}>
									<Icon
										name={selectedGender?.icon || 'male-female-outline'}
										size={22}
										color={focusedField === 'gender' ? '#E53935' : '#999'}
									/>
								</View>
								<Text
									style={[
										styles.selectText,
										!selectedGender && styles.selectPlaceholder,
									]}
								>
									{selectedGender?.label || 'Chọn giới tính'}
								</Text>
								<Icon
									name={showGenderDropdown ? 'chevron-up-outline' : 'chevron-down-outline'}
									size={20}
									color="#999"
									style={styles.selectChevron}
								/>
							</TouchableOpacity>

							{showGenderDropdown ? (
								<View style={styles.selectOptions}>
									{GENDER_OPTIONS.map(option => {
										const isSelected = formData.gender === option.value;

										return (
											<TouchableOpacity
												key={option.value}
												style={[
													styles.selectOptionItem,
													isSelected && styles.selectOptionItemActive,
												]}
												onPress={() => handleSelectGender(option.value)}
												activeOpacity={0.85}
											>
												<View style={styles.selectOptionContent}>
													<Icon
														name={option.icon}
														size={18}
														color={isSelected ? '#E53935' : '#666'}
													/>
													<Text
														style={[
															styles.selectOptionText,
															isSelected && styles.selectOptionTextActive,
														]}
													>
														{option.label}
													</Text>
												</View>
												{isSelected ? (
													<Icon name="checkmark" size={20} color="#E53935" />
												) : null}
											</TouchableOpacity>
										);
									})}
								</View>
							) : null}
						</View>

						<TouchableOpacity
							style={[styles.registerButton, submitting && styles.registerButtonDisabled]}
							onPress={handleRegister}
							disabled={submitting}
							activeOpacity={0.85}
						>
							{submitting ? (
								<>
									<ActivityIndicator size="small" color="#fff" style={styles.registerButtonLoader} />
									<Text style={styles.registerButtonText}>ĐANG XỬ LÝ</Text>
								</>
							) : (
								<Text style={styles.registerButtonText}>ĐĂNG KÝ</Text>
							)}
						</TouchableOpacity>

						<View style={styles.loginPrompt}>
							<Text style={styles.loginPromptText}>Đã có tài khoản?</Text>
							<TouchableOpacity
								activeOpacity={0.75}
								onPress={() => navigation.goBack()}
							>
								<Text style={styles.loginLink}>Đăng nhập ngay</Text>
							</TouchableOpacity>
						</View>
					</View>

					<Text style={styles.footer}>© 2025 Công ty TNHH Dược Kim Đô</Text>
					<Text style={styles.footerVersion}>Version 1.2.0</Text>
				</ScrollView>
			</KeyboardAvoidingView>
		</>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: '#FAFAFA' },
	scrollContent: { flexGrow: 1 },
	header: {
		backgroundColor: '#D32F2F',
		paddingTop: 60,
		paddingBottom: 50,
		paddingHorizontal: 25,
		borderBottomLeftRadius: 35,
		borderBottomRightRadius: 35,
		alignItems: 'center',
		position: 'relative',
		overflow: 'hidden',
	},
	backButton: {
		position: 'absolute',
		top: 22,
		left: 20,
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: 'rgba(255,255,255,0.16)',
		alignItems: 'center',
		justifyContent: 'center',
		zIndex: 2,
	},
	decorCircle1: {
		position: 'absolute',
		width: 150,
		height: 150,
		borderRadius: 75,
		backgroundColor: 'rgba(255,255,255,0.08)',
		top: -30,
		right: -40,
	},
	decorCircle2: {
		position: 'absolute',
		width: 100,
		height: 100,
		borderRadius: 50,
		backgroundColor: 'rgba(255,255,255,0.06)',
		bottom: 20,
		left: -20,
	},
	logoCard: {
		backgroundColor: '#fff',
		borderRadius: 20,
		padding: 16,
		marginBottom: 24,
		elevation: 8,
	},
	logoImage: { width: 180, height: 60 },
	welcomeText: {
		fontSize: 28,
		fontWeight: 'bold',
		color: '#fff',
		marginBottom: 8,
		textAlign: 'center',
	},
	subtitleText: {
		fontSize: 15,
		color: '#FFCDD2',
		textAlign: 'center',
		paddingHorizontal: 24,
	},
	formCard: {
		backgroundColor: '#fff',
		margin: 20,
		marginTop: -25,
		borderRadius: 28,
		padding: 28,
		elevation: 8,
	},
	infoBanner: {
		flexDirection: 'row',
		alignItems: 'center',
		backgroundColor: '#FFF4F4',
		borderRadius: 14,
		paddingHorizontal: 14,
		paddingVertical: 12,
		marginBottom: 22,
	},
	infoBannerText: {
		marginLeft: 8,
		color: '#A94442',
		fontSize: 13,
		fontWeight: '600',
		flex: 1,
	},
	inputGroup: { marginBottom: 22 },
	label: {
		fontSize: 14,
		fontWeight: '600',
		color: '#333',
		marginBottom: 10,
		marginLeft: 4,
	},
	inputWrapper: {
		flexDirection: 'row',
		alignItems: 'center',
		borderWidth: 2,
		borderColor: '#E8E8E8',
		borderRadius: 16,
		backgroundColor: '#F8F8F8',
		height: 56,
	},
	inputWrapperFocused: {
		borderColor: '#E53935',
		backgroundColor: '#FFF',
	},
	inputIconContainer: {
		width: 48,
		alignItems: 'center',
		justifyContent: 'center',
	},
	input: {
		flex: 1,
		height: 56,
		fontSize: 16,
		color: '#333',
		paddingRight: 16,
	},
	passwordInput: { paddingRight: 56 },
	eyeIcon: {
		position: 'absolute',
		right: 0,
		padding: 16,
	},
	selectWrapper: {
		flexDirection: 'row',
		alignItems: 'center',
		borderWidth: 2,
		borderColor: '#E8E8E8',
		borderRadius: 16,
		backgroundColor: '#F8F8F8',
		height: 56,
	},
	selectText: {
		flex: 1,
		fontSize: 16,
		color: '#333',
	},
	selectPlaceholder: {
		color: '#999',
	},
	selectChevron: {
		paddingHorizontal: 16,
	},
	selectOptions: {
		marginTop: 10,
		borderWidth: 2,
		borderColor: '#F0D9D9',
		borderRadius: 16,
		backgroundColor: '#FFF',
		overflow: 'hidden',
	},
	selectOptionItem: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingHorizontal: 16,
		paddingVertical: 14,
		borderBottomWidth: 1,
		borderBottomColor: '#F5E6E6',
	},
	selectOptionItemActive: {
		backgroundColor: '#FFF5F5',
	},
	selectOptionContent: {
		flexDirection: 'row',
		alignItems: 'center',
		flex: 1,
	},
	selectOptionText: {
		marginLeft: 10,
		fontSize: 15,
		fontWeight: '600',
		color: '#333',
	},
	selectOptionTextActive: {
		color: '#E53935',
	},
	registerButton: {
		backgroundColor: '#E53935',
		paddingVertical: 18,
		borderRadius: 16,
		alignItems: 'center',
		flexDirection: 'row',
		justifyContent: 'center',
		marginTop: 8,
		marginBottom: 22,
		elevation: 6,
	},
	registerButtonDisabled: {
		opacity: 0.75,
	},
	registerButtonText: {
		color: '#fff',
		fontSize: 16,
		fontWeight: 'bold',
		letterSpacing: 1.2,
		marginRight: 8,
	},
	registerButtonLoader: {
		marginRight: 10,
	},
	registerButtonIcon: { marginTop: 2 },
	loginPrompt: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
	},
	loginPromptText: {
		color: '#666',
		fontSize: 14,
		marginRight: 6,
	},
	loginLink: {
		color: '#D32F2F',
		fontSize: 14,
		fontWeight: '700',
	},
	footer: {
		textAlign: 'center',
		fontSize: 12,
		color: '#999',
		marginTop: 24,
		marginBottom: 8,
	},
	footerVersion: {
		textAlign: 'center',
		fontSize: 11,
		color: '#BBB',
		marginBottom: 30,
	},
});
