import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import * as assetController from '../controllers/asset.controller';

const router = Router();

// Asset CRUD Routes
router.get('/', authenticate, assetController.getAssets);
router.post('/', authenticate, assetController.createAsset);
router.put('/:id', authenticate, assetController.updateAsset);
router.delete('/:id', authenticate, assetController.deleteAsset);

// Asset Assignment Routes
router.post('/:id/assign', authenticate, assetController.assignAsset);
router.post('/:id/return', authenticate, assetController.returnAsset);
router.get('/user/:userId', authenticate, assetController.getUserAssets);
router.get('/my', authenticate, assetController.getMyAssets);
router.get('/code/:code', authenticate, assetController.getAssetByCode);
router.get('/:id/history', authenticate, assetController.getAssetHistory);

export default router;
