import apiClient from './apiClient';

export async function getCampaignOverview() {
  const response = await apiClient.get('/campaign/overview');
  return response.data;
}

export async function getCampaignGoals() {
  const response = await apiClient.get('/campaign/goals');
  return response.data;
}

export async function createCampaignGoal(goalData) {
  const response = await apiClient.post('/campaign/goals', goalData);
  return response.data;
}

export async function updateCampaignGoal(goalId, updates) {
  const response = await apiClient.patch(`/campaign/goals/${goalId}`, updates);
  return response.data;
}

export async function deleteCampaignGoal(goalId) {
  const response = await apiClient.delete(`/campaign/goals/${goalId}`);
  return response.data;
}
