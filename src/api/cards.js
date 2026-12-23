import api from './axios.js'
import { USE_MOCK_API } from '../services/mockAuth.js'
import { mockCardsApi } from '../services/mockModules.js'

export const registerCardholder = (data) =>
  USE_MOCK_API ? mockCardsApi.registerCardholder(data) : api.post('/cards/cardholder/register', data)

export const getCardholder = () =>
  USE_MOCK_API ? mockCardsApi.getCardholder() : api.get('/cards/cardholder/details')

export const getCards = () =>
  USE_MOCK_API ? mockCardsApi.getCards() : api.get('/cards')

export const getCardDetails = (cardId) =>
  USE_MOCK_API ? mockCardsApi.getCardDetails(cardId) : api.get(`/cards/${cardId}`)

export const createCard = (data) =>
  USE_MOCK_API ? mockCardsApi.createCard(data) : api.post('/cards', data)

export const getCard = (cardId) =>
  USE_MOCK_API ? mockCardsApi.getCardDetails(cardId) : api.get(`/cards/${cardId}`)

export const generateCardToken = (cardId) =>
  USE_MOCK_API ? mockCardsApi.generateCardToken(cardId) : api.post(`/cards/${cardId}/token`)

export const fundCard = (cardId, amountNgn) =>
  USE_MOCK_API ? mockCardsApi.fundCard(cardId, amountNgn) : api.patch(`/cards/${cardId}/fund`, { amount_ngn: amountNgn })

export const unloadCard = (cardId, amountCents) =>
  USE_MOCK_API ? mockCardsApi.unloadCard(cardId, amountCents) : api.patch(`/cards/${cardId}/unload`, { amount_cents: amountCents })

export const freezeCard = (cardId) =>
  USE_MOCK_API ? mockCardsApi.freezeCard(cardId) : api.patch(`/cards/${cardId}/freeze`)

export const unfreezeCard = (cardId) =>
  USE_MOCK_API ? mockCardsApi.unfreezeCard(cardId) : api.patch(`/cards/${cardId}/unfreeze`)

export const deleteCard = (cardId) =>
  USE_MOCK_API ? mockCardsApi.deleteCard(cardId) : api.delete(`/cards/${cardId}`)

export const getCardTransactions = (cardId, page = 1) =>
  USE_MOCK_API ? mockCardsApi.getCardTransactions(cardId, page) : api.get(`/cards/${cardId}/transactions`, { params: { page } })

export const getFxRate = () =>
  USE_MOCK_API ? mockCardsApi.getFxRate() : api.get('/cards/fx-rate')

export const revealCardDetails = async (relayUrl, token, apiKey) => {
  if (USE_MOCK_API) {
    return mockCardsApi.revealCardDetails()
  }
  const response = await fetch(
    `${relayUrl}/cards/get_card_details_from_token?token=${token}`,
    {
      headers: {
        token: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    }
  )
  if (!response.ok) {
    throw new Error('Failed to reveal card details')
  }
  const json = await response.json()
  return json.data || json
}
