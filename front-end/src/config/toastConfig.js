// src/config/toastConfig.js
import React from 'react';
import { BaseToast, ErrorToast, InfoToast } from 'react-native-toast-message';

export const toastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      style={{
        borderLeftColor: '#10B981',
        borderLeftWidth: 4,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
        minHeight: 70,
      }}
      contentContainerStyle={{
        paddingHorizontal: 12,
      }}
      text1Style={{
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
        marginBottom: 2,
      }}
      text2Style={{
        fontSize: 13,
        fontWeight: '400',
        color: '#6B7280',
        lineHeight: 18,
      }}
      text2NumberOfLines={2}
    />
  ),
  
  error: (props) => (
    <ErrorToast
      {...props}
      style={{
        borderLeftColor: '#EF4444',
        borderLeftWidth: 4,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
        minHeight: 70,
      }}
      contentContainerStyle={{
        paddingHorizontal: 12,
      }}
      text1Style={{
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
        marginBottom: 2,
      }}
      text2Style={{
        fontSize: 13,
        fontWeight: '400',
        color: '#6B7280',
        lineHeight: 18,
      }}
      text2NumberOfLines={2}
    />
  ),
  
  info: (props) => (
    <InfoToast
      {...props}
      style={{
        borderLeftColor: '#3B82F6',
        borderLeftWidth: 4,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
        minHeight: 70,
      }}
      contentContainerStyle={{
        paddingHorizontal: 12,
      }}
      text1Style={{
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
        marginBottom: 2,
      }}
      text2Style={{
        fontSize: 13,
        fontWeight: '400',
        color: '#6B7280',
        lineHeight: 18,
      }}
      text2NumberOfLines={2}
    />
  ),
  
  warning: (props) => (
    <BaseToast
      {...props}
      style={{
        borderLeftColor: '#F59E0B',
        borderLeftWidth: 4,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
        minHeight: 70,
      }}
      contentContainerStyle={{
        paddingHorizontal: 12,
      }}
      text1Style={{
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
        marginBottom: 2,
      }}
      text2Style={{
        fontSize: 13,
        fontWeight: '400',
        color: '#6B7280',
        lineHeight: 18,
      }}
      text2NumberOfLines={2}
    />
  ),
};