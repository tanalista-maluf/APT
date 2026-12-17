import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text as RNText, TextInput, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  Canvas,
  ColorMatrix,
  Group,
  Image as SkiaImage,
  ImageFormat,
  RadialGradient,
  Rect,
  Text as SkiaText,
  matchFont,
  useCanvasRef,
  useImage,
  vec,
} from "@shopify/react-native-skia";
import { Ionicons } from "@expo/vector-icons";
import {
  FILTER_GROUPS,
  PHOTO_FILTERS,
  buildFilterMatrix,
  tintRgba,
  vignetteAlpha,
} from "@/lib/colorFilters";
import { colors } from "@/lib/theme";

const CANVAS_W = 270;
const CANVAS_H = 480;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

export default function StoryPhotoEditor({
  imageUri,
  initialText = "",
  initialLocation = "",
  onCancel,
  onApply,
}: {
  imageUri: string;
  initialText?: string;
  initialLocation?: string;
  onCancel: () => void;
  onApply: (resultDataUri: string) => void;
}) {
  const img = useImage(imageUri);
  const canvasRef = useCanvasRef();

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotationStep, setRotationStep] = useState(0);

  const [filterKey, setFilterKey] = useState("none");
  const [intensity, setIntensity] = useState(80);
  const [overlayText, setOverlayText] = useState(initialText);
  const [locationText, setLocationText] = useState(initialLocation);
  const [exporting, setExporting] = useState(false);

  const panGesture = Gesture.Pan().onChange((e) => {
    setPan((prev) => ({ x: prev.x + e.changeX, y: prev.y + e.changeY }));
  });

  const pinchGesture = Gesture.Pinch().onChange((e) => {
    setZoom((prev) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev * e.scaleChange)));
  });

  const composedGesture = Gesture.Simultaneous(panGesture, pinchGesture);

  const font = useMemo(
    () => matchFont({ fontFamily: "System", fontSize: 16, fontWeight: "bold" }),
    [],
  );
  const locationFont = useMemo(
    () => matchFont({ fontFamily: "System", fontSize: 11, fontWeight: "600" }),
    [],
  );

  const filter = filterKey === "none" ? null : PHOTO_FILTERS[filterKey];
  const filterFraction = intensity / 100;
  const matrix = useMemo(() => buildFilterMatrix(filter, filterFraction), [filter, filterFraction]);
  const tint = tintRgba(filter, filterFraction);
  const vignette = vignetteAlpha(filter, filterFraction);

  const rotationDeg = rotationStep * 90;
  const isRotated = rotationDeg % 180 !== 0;
  const natW = img?.width() ?? 1;
  const natH = img?.height() ?? 1;
  const effW = isRotated ? natH : natW;
  const effH = isRotated ? natW : natH;
  const scaleToFit = Math.max(CANVAS_W / effW, CANVAS_H / effH);
  const finalScale = scaleToFit * zoom;

  const trimmedText = overlayText.trim();
  const trimmedLocation = locationText.trim();
  const textWidth = trimmedText ? font.getTextWidth(trimmedText) : 0;
  const locationLabel = trimmedLocation ? `\u{1F4CD} ${trimmedLocation}` : "";
  const locationWidth = locationLabel ? locationFont.getTextWidth(locationLabel) : 0;

  function handleApply() {
    if (!canvasRef.current) return;
    setExporting(true);
    try {
      const snapshot = canvasRef.current.makeImageSnapshot();
      const base64 = snapshot.encodeToBase64(ImageFormat.JPEG, 92);
      onApply(`data:image/jpeg;base64,${base64}`);
    } finally {
      setExporting(false);
    }
  }

  if (!img) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.canvasWrap}>
          <Canvas ref={canvasRef} style={{ width: CANVAS_W, height: CANVAS_H }}>
            <Group
              transform={[
                { translateX: CANVAS_W / 2 + pan.x },
                { translateY: CANVAS_H / 2 + pan.y },
                { rotate: (rotationDeg * Math.PI) / 180 },
                { scale: finalScale },
              ]}
            >
              <SkiaImage image={img} x={-natW / 2} y={-natH / 2} width={natW} height={natH}>
                <ColorMatrix matrix={matrix} />
              </SkiaImage>
            </Group>

            {tint ? <Rect x={0} y={0} width={CANVAS_W} height={CANVAS_H} color={tint} /> : null}

            {vignette > 0 ? (
              <Rect x={0} y={0} width={CANVAS_W} height={CANVAS_H}>
                <RadialGradient
                  c={vec(CANVAS_W / 2, CANVAS_H / 2)}
                  r={Math.max(CANVAS_W, CANVAS_H) * 0.72}
                  positions={[0.42, 1]}
                  colors={["rgba(0,0,0,0)", `rgba(0,0,0,${vignette})`]}
                />
              </Rect>
            ) : null}

            {trimmedText ? (
              <>
                <SkiaText
                  x={CANVAS_W / 2 - textWidth / 2 + 1}
                  y={CANVAS_H - 55 + 1}
                  text={trimmedText}
                  font={font}
                  color="rgba(0,0,0,0.65)"
                />
                <SkiaText
                  x={CANVAS_W / 2 - textWidth / 2}
                  y={CANVAS_H - 55}
                  text={trimmedText}
                  font={font}
                  color="white"
                />
              </>
            ) : null}

            {locationLabel ? (
              <>
                <SkiaText
                  x={CANVAS_W / 2 - locationWidth / 2 + 1}
                  y={31}
                  text={locationLabel}
                  font={locationFont}
                  color="rgba(0,0,0,0.6)"
                />
                <SkiaText
                  x={CANVAS_W / 2 - locationWidth / 2}
                  y={30}
                  text={locationLabel}
                  font={locationFont}
                  color="white"
                />
              </>
            ) : null}
          </Canvas>
        </View>
      </GestureDetector>

      <TouchableOpacity style={styles.rotateButton} onPress={() => setRotationStep((r) => (r + 1) % 4)}>
        <Ionicons name="refresh" size={16} color={colors.ink} />
        <RNText style={styles.rotateButtonText}>Girar 90°</RNText>
      </TouchableOpacity>

      <RNText style={styles.sectionLabel}>Texto sobre a imagem</RNText>
      <TextInput
        value={overlayText}
        onChangeText={setOverlayText}
        placeholder="Opcional"
        placeholderTextColor={colors.grayText}
        style={styles.textInput}
      />

      <RNText style={styles.sectionLabel}>Local (aparece com 📍)</RNText>
      <TextInput
        value={locationText}
        onChangeText={setLocationText}
        placeholder="Opcional"
        placeholderTextColor={colors.grayText}
        style={styles.textInput}
      />

      <RNText style={styles.sectionLabel}>Filtro</RNText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
        <TouchableOpacity
          style={[styles.filterChip, filterKey === "none" && styles.filterChipActive]}
          onPress={() => setFilterKey("none")}
        >
          <RNText style={[styles.filterChipText, filterKey === "none" && styles.filterChipTextActive]}>
            Original
          </RNText>
        </TouchableOpacity>
        {FILTER_GROUPS.flatMap((g) => g.items).map((item) => (
          <TouchableOpacity
            key={item.key}
            style={[styles.filterChip, filterKey === item.key && styles.filterChipActive]}
            onPress={() => setFilterKey(item.key)}
          >
            <RNText
              style={[styles.filterChipText, filterKey === item.key && styles.filterChipTextActive]}
            >
              {item.label}
            </RNText>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filterKey !== "none" ? (
        <View style={styles.sliderRow}>
          <RNText style={styles.sliderLabel}>Intensidade</RNText>
          <View style={styles.sliderButtons}>
            {[25, 50, 80, 100].map((v) => (
              <TouchableOpacity
                key={v}
                style={[styles.sliderStep, intensity === v && styles.sliderStepActive]}
                onPress={() => setIntensity(v)}
              >
                <RNText style={[styles.sliderStepText, intensity === v && styles.sliderStepTextActive]}>
                  {v}%
                </RNText>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <RNText style={styles.cancelButtonText}>Cancelar</RNText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.applyButton} onPress={handleApply} disabled={exporting}>
          {exporting ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <RNText style={styles.applyButtonText}>Aplicar</RNText>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10, alignItems: "center" },
  center: { height: CANVAS_H, alignItems: "center", justifyContent: "center" },
  canvasWrap: {
    width: CANVAS_W,
    height: CANVAS_H,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  rotateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  rotateButtonText: { fontSize: 12, fontWeight: "600", color: colors.ink },
  sectionLabel: {
    alignSelf: "flex-start",
    fontSize: 12,
    fontWeight: "700",
    color: colors.grayText,
    marginTop: 4,
  },
  textInput: {
    width: "100%",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.ink,
  },
  filterScroll: { width: "100%" },
  filterChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    marginRight: 6,
  },
  filterChipActive: { backgroundColor: colors.red, borderColor: colors.red },
  filterChipText: { fontSize: 12, fontWeight: "600", color: colors.ink },
  filterChipTextActive: { color: colors.white },
  sliderRow: { width: "100%", gap: 6 },
  sliderLabel: { fontSize: 12, color: colors.grayText },
  sliderButtons: { flexDirection: "row", gap: 6 },
  sliderStep: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  sliderStepActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  sliderStepText: { fontSize: 11, fontWeight: "600", color: colors.ink },
  sliderStepTextActive: { color: colors.white },
  actionsRow: { flexDirection: "row", gap: 10, width: "100%", marginTop: 6 },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButtonText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  applyButton: {
    flex: 1,
    backgroundColor: colors.red,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  applyButtonText: { color: colors.white, fontSize: 14, fontWeight: "700" },
});
