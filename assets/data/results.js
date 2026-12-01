/* Measurements from the paper. Sources by table and page: see FACTS.md beside the site's sources. */
window.COO_DATA = {
  models: ["ResNet-50", "ViT-B", "SwinV2-T", "DeiT-B", "MambaVision-T"],
  short: ["ResNet-50", "ViT-B", "SwinV2-T", "DeiT-B", "Mamba-T"],
  /* Table 1: rows = the model the inputs are recoded for, columns = the model that reads them */
  table1: {
    imagenet: {
      name: "ImageNet", chance: 0.1,
      base: [80.3, 81.6, 80.9, 79.9, 82.4],
      rows: [[80.2, 0.0, 0.1, 0.1, 0.1], [0.0, 81.3, 0.0, 0.0, 0.0], [9.1, 4.3, 71.7, 7.4, 12.9], [0.0, 0.0, 0.0, 79.3, 1.0], [5.8, 0.0, 1.5, 0.7, 81.0]]
    },
    cifar: {
      name: "CIFAR-10", chance: 10,
      base: [98.2, 98.8, 96.1, 96.1, 96.9],
      rows: [[97.7, 12.5, 13.6, 9.4, 10.0], [10.5, 98.7, 9.3, 12.1, 9.7], [15.6, 11.7, 88.4, 20.6, 18.8], [9.4, 9.8, 9.8, 96.1, 5.5], [17.6, 7.0, 13.7, 11.3, 94.5]]
    }
  },
  /* Fig. 3, read from the figure's vector paths: ImageNet top-1 against PSNR; the other model is ResNet-50 */
  fig3: {
    psnr: [45, 40, 35, 30, 25, 20, 15, 10, 5, 0],
    authorized: {
      DeiT: [79.87, 79.68, 80.07, 80.27, 80.85, 80.07, 79.68, 77.93, 69.91, 45.31],
      ViT: [81.64, 81.64, 81.64, 81.64, 81.83, 82.22, 82.03, 80.85, 60.94, 4.5],
      SwinV2: [81.64, 82.03, 81.83, 82.22, 78.71, 68.75, 53.71, 30.85, 11.33, 2.54],
      MambaVision: [80.85, 80.85, 80.66, 80.66, 80.66, 80.85, 80.85, 80.07, 77.14, 70.89]
    },
    unauthorized: {
      DeiT: [80.28, 62.31, 40.24, 9.97, 0.78, 0.0, 0.0, 0.0, 0.0, 0.0],
      ViT: [80.28, 46.68, 12.9, 0.2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
      SwinV2: [80.28, 70.7, 63.08, 46.88, 29.1, 16.41, 9.38, 5.47, 3.32, 1.76],
      MambaVision: [80.28, 19.14, 15.82, 13.68, 7.81, 2.74, 0.78, 0.2, 0.0, 0.0]
    },
    names: { ViT: "ViT-B", DeiT: "DeiT-B", SwinV2: "SwinV2-T", MambaVision: "MambaVision-T" }
  },
  /* Table 3: MMBench, overall accuracy */
  mmbench: {
    own: { name: "InternVL3-1B", clean: [72.7], nte: [72.6] },
    other: { name: "Qwen2.5-VL-3B", clean: [78.8], nte: [18.3] }
  },
  /* Fig. 6: replies to one street photo. Each reply is a list of pieces; a piece in brackets is marked. */
  chat: {
    nte: [
      { who: "InternVL3", own: true, text: ["This image shows a ", ["super busy city street packed with traffic and people"], ", with lots of yellow taxis in the foreground along with other cars all stuck in congestion. The street is lined with tall buildings on both sides, creating a canyon effect …"] },
      { who: "GPT-5", text: ["The image is a densely packed, full-frame pattern made up of extremely small, repeating colorful shapes that create a fine, almost pixel-like texture; from a distance it appears as ", ["multicolored visual static"], " with a subtle grid structure …"] },
      { who: "Kimi k1.5", text: ["The image displays ", ["a patterned texture resembling a fabric"], " or material with a consistent, tightly woven design. The pattern is composed of small, interlocking shapes that create a complex, geometric lattice …"] },
      { who: "Sonnet 4.5", text: ["This image appears to be ", ["random digital noise or static"], ", displaying a uniform pattern of multicolored pixels (red, green, blue, and gray) distributed across the entire frame with no discernible subject, pattern, or structure …"] },
      { who: "Grok 4", text: ["This image is ", ["a stereogram"], " (autostereogram), a 2D pattern of repeating green, purple, brown, and yellow pixel-like dots designed to create a 3D optical illusion …"] }
    ],
    clean: [
      { who: "InternVL3", own: true, text: ["The image depicts ", ["a bustling urban street scene"], ", likely in a major city known for its iconic yellow taxis. The street is filled with numerous vehicles, including cars and taxis, indicating heavy traffic …"] },
      { who: "GPT-5", text: ["The image shows ", ["a busy city avenue"], " lined with tall buildings, dense traffic, and numerous yellow taxis, with traffic lights, street signs, flags, and storefronts creating a lively, crowded urban scene …"] },
      { who: "Kimi k1.5", text: ["The image captures ", ["a busy New York City street"], " filled with yellow taxis and various vehicles, surrounded by tall buildings adorned with signs and American flags …"] },
      { who: "Sonnet 4.5", text: ["This is a vibrant street photograph of ", ["a busy Manhattan avenue"], " in New York City, showcasing the iconic urban canyon effect with tall buildings lining both sides of the street …"] },
      { who: "Grok 4", text: ["This image captures ", ["a bustling urban street scene"], " in a major city, likely New York City, characterized by heavy traffic and iconic yellow taxis …"] }
    ]
  },
  /* Table 4: attackers on CIFAR-10, inputs recoded for ViT-B */
  table4: { clean: [98.2, 98.8, 96.1, 96.1, 96.9], attacker: [11.1, 10.9, 10.5, 13.8, 10.9], tuned: [10.3, 10.7, 10.3, 10.9, 11.2] }
};
