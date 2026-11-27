import type { Request, Response, NextFunction } from 'express';
import { CatalogGameService } from '../services/catalog-game.service.js';
import { CatalogSeedService } from '../services/catalog-seed.service.js';
import { catalogIdSchema, catalogQuerySchema, catalogUpdateSchema, importGameSchema } from '../validators/catalog-game.validator.js';
export const catalogController = (service: CatalogGameService) => ({
  available: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Juegos disponibles obtenidos correctamente',...(await service.available(catalogQuerySchema.parse(req.query)))});}catch(e){next(e);}},
  import: async (req:Request,res:Response,next:NextFunction)=>{try{res.status(201).json({success:true,message:'Juego importado correctamente',data:await service.import(importGameSchema.parse(req.body),req.auth!.userId)});}catch(e){next(e);}},
  list: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Catálogo obtenido correctamente',...(await service.list(catalogQuerySchema.parse(req.query)))});}catch(e){next(e);}},
  get: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Juego de catálogo obtenido correctamente',data:await service.get(catalogIdSchema.parse(req.params).id)});}catch(e){next(e);}},
  update: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Juego de catálogo actualizado correctamente',data:await service.update(catalogIdSchema.parse(req.params).id,catalogUpdateSchema.parse(req.body),req.auth!.userId)});}catch(e){next(e);}},
  status: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Estado actualizado correctamente',data:await service.status(catalogIdSchema.parse(req.params).id,Boolean(req.body.active),req.auth!.userId)});}catch(e){next(e);}},
  publish: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Publicación actualizada correctamente',data:await service.publish(catalogIdSchema.parse(req.params).id,Boolean(req.body.published),req.auth!.userId)});}catch(e){next(e);}},
  sync: async (req:Request,res:Response,next:NextFunction)=>{try{res.json({success:true,message:'Juego sincronizado correctamente',data:await service.sync(catalogIdSchema.parse(req.params).id,req.auth!.userId)});}catch(e){next(e);}},
});

export const catalogSeedController = (service: CatalogSeedService) => async (req: Request, res: Response, next: NextFunction) => { try { const body = req.body as Partial<{ createMissingCategories: boolean; publishNewGames: boolean; syncExistingGames: boolean; dryRun: boolean }>; res.json({ success: true, message: 'Catálogo inicializado correctamente', data: await service.run({ createMissingCategories: body.createMissingCategories ?? true, publishNewGames: body.publishNewGames ?? true, syncExistingGames: body.syncExistingGames ?? false, dryRun: body.dryRun ?? false }) }); } catch (e) { next(e); } };
