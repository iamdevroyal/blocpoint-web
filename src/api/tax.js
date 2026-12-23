import apiClient from './axios'
import { USE_MOCK_API } from '../services/mockAuth'
import { mockTaxApi } from '../services/mockModules'

export const getTaxDashboard = () =>
  USE_MOCK_API ? mockTaxApi.getTaxDashboard() : apiClient.get('/tax/dashboard')

export const getTaxRecords = (params = {}) =>
  USE_MOCK_API ? mockTaxApi.getTaxRecords(params) : apiClient.get('/tax/records', { params })

export const getTaxSummary = (period) =>
  USE_MOCK_API ? mockTaxApi.getTaxSummary(period) : apiClient.get(`/tax/summary/${period}`)

export const getTaxReports = (params = {}) =>
  USE_MOCK_API ? mockTaxApi.getTaxReports(params) : apiClient.get('/tax/reports', { params })

export const getTaxSettings = () =>
  USE_MOCK_API ? mockTaxApi.getTaxSettings() : apiClient.get('/tax/settings')

export const updateTaxSettings = (data) =>
  USE_MOCK_API ? mockTaxApi.updateTaxSettings(data) : apiClient.put('/tax/settings', data)

export const getTaxSubmissions = () =>
  USE_MOCK_API ? mockTaxApi.getTaxSubmissions() : apiClient.get('/tax/submissions')

export const downloadTaxReceipt = (submissionId) =>
  USE_MOCK_API
    ? mockTaxApi.downloadTaxReceipt(submissionId)
    : apiClient.get(`/tax/submissions/${submissionId}/receipt`, { responseType: 'blob' })

export const remitTax = (data) =>
  USE_MOCK_API ? mockTaxApi.remitTax(data) : apiClient.post('/tax/remit', data)

export const exportTaxReport = (params) =>
  USE_MOCK_API
    ? mockTaxApi.exportTaxReport(params)
    : apiClient.get('/tax/reports/export', { params, responseType: 'blob' })

export const evaluateTax = (data) =>
  USE_MOCK_API ? mockTaxApi.evaluateTax(data) : apiClient.post('/tax/evaluate', data)

export const reserveTaxEvents = (eventIds) =>
  USE_MOCK_API ? mockTaxApi.reserveTaxEvents(eventIds) : apiClient.post('/tax/reserve', { event_ids: eventIds })
