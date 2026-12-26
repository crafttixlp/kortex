// Hilfsfaden für tests/laeufe.js: rechnet freie Startzahlen bis zum verlangten Tag und legt die Haltepunkte auf die Platte.
import { workerData } from 'node:worker_threads';
import { abarbeiten } from './laeufe.js';

abarbeiten(workerData.seeds, workerData.bis, workerData.v);
