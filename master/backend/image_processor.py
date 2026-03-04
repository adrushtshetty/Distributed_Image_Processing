# from PIL import Image
# import base64
# import io
# import logging

# logger = logging.getLogger(__name__)

# class ImageProcessor:
#     TILE_SIZE = 512
    
#     def tile_image(self, image_path: str, tile_size: int = 512):
#         """
#         Split image into 512x512 tiles and return tile info.
        
#         Returns list of tile metadata with original image tile data
#         """
#         try:
#             img = Image.open(image_path)
#             tiles = []
            
#             width, height = img.size
#             logger.info(f"[v0] Tiling image {width}x{height}")
            
#             for y in range(0, height, tile_size):
#                 for x in range(0, width, tile_size):
#                     # Define tile boundaries
#                     right = min(x + tile_size, width)
#                     bottom = min(y + tile_size, height)
                    
#                     # Crop tile from original image
#                     tile = img.crop((x, y, right, bottom))
                    
#                     # Convert to base64 for Kafka transmission
#                     tile_bytes = io.BytesIO()
#                     tile.save(tile_bytes, format="PNG")
#                     tile_b64 = base64.b64encode(tile_bytes.getvalue()).decode()
                    
#                     tiles.append({
#                         "tile_b64": tile_b64,
#                         "position_x": x,
#                         "position_y": y,
#                         "tile_width": right - x,
#                         "tile_height": bottom - y
#                     })
            
#             logger.info(f"[v0] Generated {len(tiles)} tiles")
#             return tiles
#         except Exception as e:
#             logger.error(f"[v0] Error tiling image: {str(e)}")
#             raise

#     def reconstruct_image(self, tiles_data: list, original_width: int, original_height: int):
#         """
#         Reconstruct image from processed tiles received from workers.
        
#         Takes list of tile data (binary) and reconstructs final image
#         """
#         try:
#             result = Image.new("RGB", (original_width, original_height))
#             logger.info(f"[v0] Reconstructing image {original_width}x{original_height} from {len(tiles_data)} tiles")
            
#             for tile_info in tiles_data:
#                 tile_data = tile_info.get("processed_data")
#                 position_x = tile_info.get("position_x")
#                 position_y = tile_info.get("position_y")
                
#                 # Validate positions are not None
#                 if position_x is None or position_y is None:
#                     logger.warning(f"[v0] Skipping tile with missing position: x={position_x}, y={position_y}")
#                     continue
                
#                 # Convert binary data to PIL Image
#                 if isinstance(tile_data, bytes):
#                     tile = Image.open(io.BytesIO(tile_data))
#                 else:
#                     # If stored as base64
#                     tile_bytes = base64.b64decode(tile_data)
#                     tile = Image.open(io.BytesIO(tile_bytes))
                
#                 # Paste tile into result image at original position
#                 result.paste(tile, (int(position_x), int(position_y)))
            
#             logger.info("[v0] Image reconstruction complete")
#             return result
#         except Exception as e:
#             logger.error(f"[v0] Error reconstructing image: {str(e)}")
#             raise



from PIL import Image
import base64
import io
import logging

logger = logging.getLogger(__name__)

class ImageProcessor:
    TILE_SIZE = 512
    HALO = 16  # overlap in pixels

    @staticmethod
    def _to_b64(img: Image.Image) -> str:
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return base64.b64encode(buf.getvalue()).decode()

    def tile_image(self, image_path: str, tile_size: int = 512, halo: int = None):
        """
        Create tiles with a small halo so filters don't create seams.
        Workers MUST crop the halo away using `crop_box_within_padded`.
        """
        img = Image.open(image_path).convert("RGB")
        w, h = img.size
        halo = self.HALO if halo is None else int(halo)
        tiles = []

        logger.info(f"[v0] Tiling image {w}x{h} with tile={tile_size}, halo={halo}")

        for y in range(0, h, tile_size):
            for x in range(0, w, tile_size):
                inner_right  = min(x + tile_size, w)
                inner_bottom = min(y + tile_size, h)

                # clamp the padded crop to image bounds
                pad_left   = min(halo, x)
                pad_top    = min(halo, y)
                pad_right  = min(halo, w - inner_right)
                pad_bottom = min(halo, h - inner_bottom)

                crop_left   = x - pad_left
                crop_top    = y - pad_top
                crop_right  = inner_right + pad_right
                crop_bottom = inner_bottom + pad_bottom

                padded_tile = img.crop((crop_left, crop_top, crop_right, crop_bottom))

                tiles.append({
                    "tile_b64": self._to_b64(padded_tile),

                    # where to paste the final (cropped) tile
                    "position_x": x,
                    "position_y": y,
                    "tile_width": inner_right - x,
                    "tile_height": inner_bottom - y,

                    # tell the worker how to crop halo away AFTER processing
                    "crop_box_within_padded": [
                        pad_left,
                        pad_top,
                        pad_left + (inner_right - x),
                        pad_top + (inner_bottom - y),
                    ],
                })

        logger.info(f"[v0] Generated {len(tiles)} tiles")
        return tiles

    def reconstruct_image(self, tiles_data: list, original_width: int, original_height: int):
        """
        Reconstruct from already-cropped tiles (workers return inner region).
        """
        try:
            result = Image.new("RGB", (original_width, original_height))
            logger.info(f"[v0] Reconstructing image {original_width}x{original_height} from {len(tiles_data)} tiles")

            for t in tiles_data:
                tile_data = t.get("processed_data")
                x, y = t.get("position_x"), t.get("position_y")
                if tile_data is None or x is None or y is None:
                    continue

                # decode -> RGB
                if isinstance(tile_data, bytes):
                    tile = Image.open(io.BytesIO(tile_data)).convert("RGB")
                else:
                    tile = Image.open(io.BytesIO(base64.b64decode(tile_data))).convert("RGB")

                # force expected size just in case
                ew = int(t.get("tile_width") or tile.width)
                eh = int(t.get("tile_height") or tile.height)
                if tile.size != (ew, eh):
                    tile = tile.resize((ew, eh), Image.BILINEAR)

                result.paste(tile, (int(x), int(y)))

            logger.info("[v0] Image reconstruction complete")
            return result
        except Exception as e:
            logger.error(f"[v0] Error reconstructing image: {str(e)}")
            raise

