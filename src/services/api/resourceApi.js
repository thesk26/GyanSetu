import {apiRequest} from './client';

export const listResources = (resource, params={}) =>
apiRequest(`/api/${resource}?${new URLSearchParams(params).toString()}`);

export const getResource = (resource,id) => apiRequest(`/api/${resource}/${id}`);
