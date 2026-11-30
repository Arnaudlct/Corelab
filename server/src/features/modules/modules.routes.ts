import { Router } from 'express';
import requireAuth from '../../middlewares/requireAuth.middlewares.ts';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import * as controller from './modules.controller.ts';

const router = Router();

router.use(requireAuth);
router.use(requireRole(['teacher']));

router.get('/', controller.list);
router.get('/:id', controller.getOne);
router.post('/', controller.create);
router.put('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;