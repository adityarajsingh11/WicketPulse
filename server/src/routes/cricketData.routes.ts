import { Router, type Request, type Response } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { cricketDataService } from '../services/cricketData/cricketData.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createCricketDataRouter(): Router {
  const router = Router();

  router.get(
    '/live',
    asyncHandler(async (_req: Request, res: Response) => {
      const result = await cricketDataService.getLiveMatches();
      res.status(HTTP_STATUS.OK).json(result);
    })
  );

  router.get(
    '/fixtures',
    asyncHandler(async (req: Request, res: Response) => {
      const rawOffset = Number(req.query.offset ?? 0);
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
      const result = await cricketDataService.getFixtures(offset);
      res.status(HTTP_STATUS.OK).json(result);
    })
  );

  router.get(
    '/matches/:id',
    asyncHandler(async (req: Request, res: Response) => {
      const matchId = String(req.params.id ?? '').trim();
      const match = await cricketDataService.getMatchById(matchId);
      if (!match) {
        throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
      }
      res.status(HTTP_STATUS.OK).json({ match });
    })
  );

  router.get(
    '/matches/:id/scorecard',
    asyncHandler(async (req: Request, res: Response) => {
      const matchId = String(req.params.id ?? '').trim();
      const scorecard = await cricketDataService.getScorecard(matchId);
      if (!scorecard) {
        throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
      }
      res.status(HTTP_STATUS.OK).json({ scorecard });
    })
  );

  router.get(
    '/matches/:id/ball-by-ball',
    asyncHandler(async (req: Request, res: Response) => {
      const matchId = String(req.params.id ?? '').trim();
      const result = await cricketDataService.getBallByBall(matchId);
      if (!result) {
        throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
      }
      res.status(HTTP_STATUS.OK).json(result);
    })
  );

  router.get(
    '/teams',
    asyncHandler(async (req: Request, res: Response) => {
      const q = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : undefined;
      const teams = await cricketDataService.getTeams(q);
      res.status(HTTP_STATUS.OK).json({ teams });
    })
  );

  router.get(
    '/players/:id',
    asyncHandler(async (req: Request, res: Response) => {
      const playerId = String(req.params.id ?? '').trim();
      const player = await cricketDataService.getPlayer(playerId);
      if (!player) {
        res.status(HTTP_STATUS.OK).json({
          player: null,
          supported: false,
          message: 'Player details unavailable (requires configured CricketData API key).'
        });
        return;
      }
      res.status(HTTP_STATUS.OK).json({ player, supported: true });
    })
  );

  router.get(
    '/series',
    asyncHandler(async (req: Request, res: Response) => {
      const rawOffset = Number(req.query.offset ?? 0);
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
      const series = await cricketDataService.getSeries(offset);
      res.status(HTTP_STATUS.OK).json({ series });
    })
  );

  router.get(
    '/data-health',
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(HTTP_STATUS.OK).json(cricketDataService.getHealthStatus());
    })
  );

  return router;
}
